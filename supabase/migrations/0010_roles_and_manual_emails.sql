-- =====================================================================
-- UDBHAV 2K27 — Three roles and manual payment emails
--
-- Roles: Admin (admin_users), Lab Lead / Tech Lead (lab_tech_leads) and
-- Payment Verifier (payment_verifiers).
--
-- 1. The Coordinator role becomes "lab_tech_lead" in the database too:
--      coordinators          -> lab_tech_leads
--      tasks.coordinator_id  -> tasks.lead_id
--      'coordinator'         -> 'lab_tech_lead'  (tasks.source, audit_log)
--    Rows, IDs, logins, assigned domains and history are kept. A read-only
--    view named "coordinators" stays behind so that the website version from
--    before this change can still sign leads in until it is redeployed.
-- 2. payment_verifiers: accounts an admin invites, pauses and revokes.
-- 3. Payment decisions record who made them and in which role. An admin can
--    reopen or override a decision, always with a reason.
-- 4. email_logs records who sent an email, resends and the mail server's
--    answer. No email is sent by the database.
--
-- No row is deleted and RLS stays enabled. Safe to run more than once.
-- Apply after 0009, and deploy the Edge Functions directly afterwards: the
-- old coordinator-api does not know the renamed columns.
--
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Coordinator -> Lab Lead / Tech Lead
-- ---------------------------------------------------------------------
do $$ begin
  if to_regclass('public.lab_tech_leads') is null then
    alter table public.coordinators rename to lab_tech_leads;
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'tasks' and column_name = 'coordinator_id'
  ) then
    alter table public.tasks rename column coordinator_id to lead_id;
  end if;
  if to_regprocedure('public.is_lab_tech_lead()') is null then
    alter function public.is_coordinator() rename to is_lab_tech_lead;
  end if;
  if to_regprocedure('public.lab_tech_lead_id_for_user(uuid)') is null then
    alter function public.coordinator_id_for_user(uuid) rename to lab_tech_lead_id_for_user;
  end if;
end $$;

-- The bodies name the table, so they are written again for its new name.
create or replace function public.is_lab_tech_lead() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.lab_tech_leads l where l.user_id = auth.uid() and l.is_active
  );
$$;
create or replace function public.lab_tech_lead_id_for_user(p_user uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select l.id from public.lab_tech_leads l where l.user_id = p_user and l.is_active;
$$;

drop policy if exists "admins read coordinators" on public.lab_tech_leads;
drop policy if exists "coordinator reads own row" on public.lab_tech_leads;
drop policy if exists "admins read lab_tech_leads" on public.lab_tech_leads;
create policy "admins read lab_tech_leads" on public.lab_tech_leads for
select to authenticated using (public.is_admin());
drop policy if exists "lead reads own row" on public.lab_tech_leads;
create policy "lead reads own row" on public.lab_tech_leads for
select to authenticated using (user_id = auth.uid());
drop policy if exists "coordinators read own tasks" on public.tasks;
drop policy if exists "leads read own tasks" on public.tasks;
create policy "leads read own tasks" on public.tasks for
select to authenticated using (
    public.is_lab_tech_lead()
    and lead_id = public.lab_tech_lead_id_for_user(auth.uid())
  );

-- Runs with the reader's own rights, so the policies above still apply.
create or replace view public.coordinators with (security_invoker = true) as
select * from public.lab_tech_leads;
revoke all on public.coordinators from anon, authenticated;
grant select on public.coordinators to authenticated, service_role;

alter table public.tasks drop constraint if exists tasks_source_check;
update public.tasks set source = 'lab_tech_lead' where source = 'coordinator';
alter table public.tasks alter column source set default 'lab_tech_lead';
alter table public.tasks
add constraint tasks_source_check check (source in ('lab_tech_lead', 'admin'));

-- audit_log refuses changes. Only the old role name is translated here; who,
-- what and when stay exactly as recorded.
alter table public.audit_log drop constraint if exists audit_log_actor_role_check;
alter table public.audit_log disable trigger audit_log_append_only;
update public.audit_log set
  actor_role = case when actor_role = 'coordinator' then 'lab_tech_lead' else actor_role end,
  action = regexp_replace(action, '^coordinator_', 'lead_'),
  entity = case when entity = 'coordinators' then 'lab_tech_leads' else entity end
where actor_role = 'coordinator' or action like 'coordinator\_%' or entity = 'coordinators';
alter table public.audit_log enable trigger audit_log_append_only;
alter table public.audit_log
add constraint audit_log_actor_role_check check (
    actor_role in ('admin', 'lab_tech_lead', 'payment_verifier', 'system')
  );
create index if not exists audit_log_actor_idx on public.audit_log (actor_user_id, created_at desc);

-- ---------------------------------------------------------------------
-- 2. Payment Verifiers
-- ---------------------------------------------------------------------
create table if not exists public.payment_verifiers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  email text not null unique check (char_length(trim(email)) > 3),
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  -- Paused by an admin. Work already done stays recorded.
  is_active boolean not null default true,
  deactivated_at timestamptz,
  -- Access taken away for good; a new invitation is needed to return.
  revoked_at timestamptz,
  invited_by uuid references auth.users (id) on delete set null,
  invited_at timestamptz not null default now(),
  -- First sign-in, once the verifier has set a password.
  accepted_at timestamptz,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists payment_verifiers_set_updated_at on public.payment_verifiers;
create trigger payment_verifiers_set_updated_at before update on public.payment_verifiers
for each row execute function public.set_updated_at();

alter table public.payment_verifiers enable row level security;
revoke all on public.payment_verifiers from anon, authenticated;
grant select on public.payment_verifiers to authenticated;
drop policy if exists "admins read payment_verifiers" on public.payment_verifiers;
create policy "admins read payment_verifiers" on public.payment_verifiers for
select to authenticated using (public.is_admin());
drop policy if exists "verifier reads own row" on public.payment_verifiers;
create policy "verifier reads own row" on public.payment_verifiers for
select to authenticated using (user_id = auth.uid());
grant select, insert, update, delete on public.payment_verifiers to service_role;

-- 'admin', 'payment_verifier' or null: who may decide a payment.
create or replace function public.payment_reviewer_role(p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.admin_users a where a.user_id = p_user) then 'admin'
    when exists (
      select 1 from public.payment_verifiers v
      where v.user_id = p_user and v.is_active and v.revoked_at is null
    ) then 'payment_verifier'
  end;
$$;

-- ---------------------------------------------------------------------
-- 3. Payment decisions
-- ---------------------------------------------------------------------
alter table public.payments
  add column if not exists verification_started_by uuid references auth.users (id) on delete set null,
  add column if not exists verification_started_email text,
  add column if not exists reviewed_by_email text,
  add column if not exists reviewed_by_role text;
create index if not exists payments_status_idx on public.payments (payment_status);

create or replace function public.write_status_audit(
  p_action text, p_entity text, p_entity_id uuid, p_team uuid,
  p_previous jsonb, p_new jsonb, p_details jsonb
) returns void language plpgsql security definer set search_path = public as $$
declare v_actor uuid := nullif(current_setting('app.actor_id', true), '')::uuid;
begin
  insert into public.audit_log (
    actor_user_id, actor_email, actor_role, action, entity, entity_id,
    team_ref, previous_value, new_value, details
  ) values (
    v_actor, nullif(current_setting('app.actor_email', true), ''),
    case when v_actor is null then 'system'
      else coalesce(public.payment_reviewer_role(v_actor), 'system') end,
    p_action, p_entity, p_entity_id::text, p_team, p_previous, p_new, p_details
  );
end;
$$;

-- As in 0009, plus: only inside reopen_payment() may a decided payment go
-- back to review ('app.override_reason' is set there and nowhere else).
create or replace function public.guard_payment_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_reopening boolean :=
    coalesce(current_setting('app.override_reason', true), '') <> ''
    and new.payment_status = 'under_review'
    and (new.amount, new.transaction_id, new.team_id, new.round)
      is not distinct from (old.amount, old.transaction_id, old.team_id, old.round);
begin
  if v_reopening then return new; end if;
  if old.payment_status = 'approved' and (
    new.payment_status, new.amount, new.transaction_id, new.team_id, new.round
  ) is distinct from (
    old.payment_status, old.amount, old.transaction_id, old.team_id, old.round
  ) then
    raise exception 'PAYMENT_ALREADY_VERIFIED';
  end if;
  if new.payment_status is distinct from old.payment_status and not (
    (old.payment_status = 'pending' and new.payment_status in ('under_review', 'approved', 'rejected', 'correction_requested'))
    or (old.payment_status = 'under_review' and new.payment_status in ('approved', 'rejected', 'correction_requested'))
    or (old.payment_status in ('rejected', 'correction_requested') and new.payment_status = 'under_review')
  ) then
    raise exception 'INVALID_PAYMENT_TRANSITION: % to %', old.payment_status, new.payment_status;
  end if;
  return new;
end;
$$;

create or replace function public.log_payment_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_code text := (select team_id from public.teams where id = new.team_id);
  v_reason_code text := nullif(current_setting('app.reason_code', true), '');
  v_override text := nullif(current_setting('app.override_reason', true), '');
begin
  if tg_op = 'UPDATE' and new.payment_status = old.payment_status then return new; end if;
  perform public.write_status_audit(
    case
      when tg_op = 'INSERT' then 'payment_submitted'
      when new.payment_status = 'under_review' and v_override is not null then 'payment_reopened'
      when new.payment_status = 'under_review' then 'payment_resubmitted'
      else 'payment_' || new.payment_status
    end,
    'payments', new.id, new.team_id,
    case when tg_op = 'UPDATE' then jsonb_build_object(
      'status', old.payment_status, 'transaction_id', old.transaction_id) end,
    jsonb_build_object('status', new.payment_status, 'transaction_id', new.transaction_id),
    jsonb_strip_nulls(jsonb_build_object(
      'team_id', v_code, 'round', new.round, 'amount', new.amount,
      'received_amount', new.received_amount, 'received_on', new.received_on,
      'reason', case when new.payment_status = 'under_review' then v_override
        else new.rejection_reason end,
      'reason_code', v_reason_code,
      'previous_reviewer', case when tg_op = 'UPDATE' and v_override is not null
        then old.reviewed_by_email end,
      'submitted_at', coalesce(new.submitted_at, new.created_at)))
  );
  return new;
end;
$$;

create or replace function public.guard_registration_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.registration_status is not distinct from old.registration_status then return new; end if;
  if old.registration_status = 'confirmed' and not (
    new.registration_status = 'pending_payment'
    and coalesce(current_setting('app.override_reason', true), '') <> ''
  ) then
    raise exception 'REGISTRATION_ALREADY_CONFIRMED';
  end if;
  if new.registration_status = 'confirmed' and not (
    public.team_is_complete(new.id)
    and exists (
      select 1 from public.payments p
      where p.team_id = new.id and p.round = 1 and p.payment_status = 'approved'
    )
  ) then
    raise exception 'REGISTRATION_NOT_CONFIRMABLE';
  end if;
  perform public.write_status_audit(
    'registration_' || new.registration_status, 'teams', new.id, new.id,
    jsonb_build_object('status', old.registration_status),
    jsonb_build_object('status', new.registration_status),
    jsonb_build_object('team_id', new.team_id)
  );
  return new;
end;
$$;

-- As in 0009, but an active Payment Verifier may decide too, and the row says
-- who decided. The row lock makes a second, simultaneous decision fail.
create or replace function public.decide_payment(
  p_payment uuid,
  p_decision text,
  p_actor uuid,
  p_actor_email text,
  p_reason text default null,
  p_reason_code text default null,
  p_received_amount numeric default null,
  p_received_on date default null
) returns table (payment_status text, registration_status text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v public.payments%rowtype;
  v_expected numeric;
  v_role text := public.payment_reviewer_role(p_actor);
begin
  if v_role is null then raise exception 'REVIEWER_REQUIRED'; end if;
  if p_decision not in ('approved', 'rejected', 'correction_requested') then
    raise exception 'INVALID_DECISION';
  end if;
  select * into v from public.payments p where p.id = p_payment for update;
  if not found then raise exception 'PAYMENT_NOT_FOUND'; end if;
  if v.payment_status not in ('pending', 'under_review') then
    raise exception 'PAYMENT_FINALIZED';
  end if;

  if p_decision = 'approved' then
    v_expected := public.expected_payment_amount(v.team_id, v.round);
    if v.amount is distinct from v_expected then raise exception 'AMOUNT_MISMATCH'; end if;
    if p_received_amount is distinct from v_expected or p_received_on is null then
      raise exception 'RECEIPT_NOT_CONFIRMED';
    end if;
    if v.screenshot_path is null then raise exception 'SCREENSHOT_MISSING'; end if;
    if not public.team_is_complete(v.team_id) then raise exception 'REGISTRATION_INCOMPLETE'; end if;
    if v.round = 2 and not exists (
      select 1 from public.teams t
      where t.id = v.team_id and t.registration_status = 'confirmed' and t.shortlisted_at is not null
    ) then raise exception 'TEAM_NOT_SHORTLISTED'; end if;
    if exists (
      select 1 from public.payments p
      where p.id <> v.id
        and upper(regexp_replace(p.transaction_id, '\s', '', 'g'))
          = upper(regexp_replace(v.transaction_id, '\s', '', 'g'))
    ) then raise exception 'DUPLICATE_TRANSACTION'; end if;
  elsif coalesce(trim(p_reason), '') = '' then
    raise exception 'REASON_REQUIRED';
  end if;

  perform public.set_audit_actor(p_actor, p_actor_email);
  perform set_config('app.reason_code', coalesce(p_reason_code, ''), true);

  update public.payments p set
    payment_status = p_decision,
    rejection_reason = case when p_decision = 'approved' then null else left(trim(p_reason), 500) end,
    reviewed_by = p_actor,
    reviewed_by_email = p_actor_email,
    reviewed_by_role = v_role,
    reviewed_at = now(),
    verification_started_at = coalesce(p.verification_started_at, now()),
    received_amount = case when p_decision = 'approved' then p_received_amount end,
    received_on = case when p_decision = 'approved' then p_received_on end,
    receipt_confirmed_at = case when p_decision = 'approved' then now() end
  where p.id = v.id;

  -- Only the Round 1 payment decides the registration.
  if v.round = 1 and p_decision <> 'correction_requested' then
    update public.teams t set registration_status =
      case when p_decision = 'approved' then 'confirmed' else 'rejected' end
    where t.id = v.team_id;
  end if;

  return query
  select p.payment_status, t.registration_status
  from public.payments p join public.teams t on t.id = p.team_id
  where p.id = v.id;
end;
$$;

-- Admin only: put a decided payment back under review. A Round 1 payment also
-- takes the confirmation back, so the team leaves every confirmed total.
create or replace function public.reopen_payment(
  p_payment uuid, p_actor uuid, p_actor_email text, p_reason text
) returns void language plpgsql security definer set search_path = public as $$
declare v public.payments%rowtype;
begin
  if public.payment_reviewer_role(p_actor) is distinct from 'admin' then
    raise exception 'ADMIN_REQUIRED';
  end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'OVERRIDE_REASON_REQUIRED'; end if;
  select * into v from public.payments p where p.id = p_payment for update;
  if not found then raise exception 'PAYMENT_NOT_FOUND'; end if;
  if v.payment_status not in ('approved', 'rejected', 'correction_requested') then
    raise exception 'PAYMENT_NOT_DECIDED';
  end if;

  perform public.set_audit_actor(p_actor, p_actor_email);
  perform set_config('app.reason_code', '', true);
  perform set_config('app.override_reason', left(trim(p_reason), 500), true);
  update public.payments set
    payment_status = 'under_review',
    verification_started_at = now(),
    verification_started_by = p_actor,
    verification_started_email = p_actor_email,
    rejection_reason = null, reviewed_by = null, reviewed_by_email = null,
    reviewed_by_role = null, reviewed_at = null,
    received_amount = null, received_on = null, receipt_confirmed_at = null
  where id = v.id;
  if v.round = 1 then
    update public.teams set registration_status = 'pending_payment'
    where id = v.team_id and registration_status <> 'pending_payment';
  end if;
  perform set_config('app.override_reason', '', true);
end;
$$;

-- Admin only: replace a decision with a different one, in one transaction.
create or replace function public.override_payment(
  p_payment uuid,
  p_decision text,
  p_actor uuid,
  p_actor_email text,
  p_override_reason text,
  p_reason text default null,
  p_reason_code text default null,
  p_received_amount numeric default null,
  p_received_on date default null
) returns table (payment_status text, registration_status text)
language plpgsql security definer set search_path = public as $$
begin
  if exists (
    select 1 from public.payments p where p.id = p_payment and p.payment_status = p_decision
  ) then raise exception 'SAME_DECISION'; end if;
  perform public.reopen_payment(p_payment, p_actor, p_actor_email, p_override_reason);
  return query select * from public.decide_payment(
    p_payment, p_decision, p_actor, p_actor_email,
    p_reason, p_reason_code, p_received_amount, p_received_on);
end;
$$;

-- As in 0009, and a resubmission also forgets the previous reviewer.
create or replace function public.resubmit_payment(
  p_team uuid, p_round smallint, p_transaction_id text, p_screenshot_path text
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  update public.payments set
    transaction_id = trim(p_transaction_id),
    screenshot_path = p_screenshot_path,
    amount = public.expected_payment_amount(p_team, p_round),
    payment_status = 'under_review',
    submitted_at = now(),
    verification_started_at = null, verification_started_by = null,
    verification_started_email = null,
    rejection_reason = null, reviewed_by = null, reviewed_by_email = null,
    reviewed_by_role = null, reviewed_at = null,
    received_amount = null, received_on = null, receipt_confirmed_at = null
  where team_id = p_team and round = p_round
    and payment_status in ('rejected', 'correction_requested')
  returning id into v_id;
  if v_id is not null and p_round = 1 then
    update public.teams set registration_status = 'pending_payment'
    where id = p_team and registration_status = 'rejected';
  end if;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Email log: who sent it, resends, the mail server's answer
-- ---------------------------------------------------------------------
alter table public.email_logs
  add column if not exists sent_by uuid references auth.users (id) on delete set null,
  add column if not exists sent_by_email text,
  add column if not exists sent_by_role text,
  add column if not exists is_resend boolean not null default false,
  add column if not exists provider_response text;
create index if not exists email_logs_payment_idx on public.email_logs (payment_id, created_at desc);

alter table public.email_logs drop constraint if exists email_logs_email_type_check;
alter table public.email_logs
add constraint email_logs_email_type_check check (
    email_type in (
      'registration_confirmation',
      'payment_approved',
      'payment_rejected',
      'payment_correction_requested',
      'verifier_invitation',
      'verifier_access_reset',
      'test'
    )
  );

-- ---------------------------------------------------------------------
-- 5. Privileges: the functions above are for the Edge Functions only
-- ---------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array [
    'public.payment_reviewer_role(uuid)',
    'public.decide_payment(uuid, text, uuid, text, text, text, numeric, date)',
    'public.reopen_payment(uuid, uuid, text, text)',
    'public.override_payment(uuid, text, uuid, text, text, text, text, numeric, date)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
