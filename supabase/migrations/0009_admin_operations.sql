-- =====================================================================
-- UDBHAV 2K27 — Admin operations platform
--
-- 1. payments: receipt confirmation, a "correction_requested" state, and
--    atomic decision / resubmission functions. A payment can only be approved
--    when an admin confirms that the expected amount really arrived.
-- 2. Guards in the database: approved payments are final, and a registration
--    can only become "confirmed" with an approved Round 1 payment and a
--    complete team.
-- 3. audit_log becomes append-only and records every payment and registration
--    status change with its previous and new value.
-- 4. ppt_submissions: one Round 1 PPT per team plus its evaluation.
-- 5. system_events: technical errors reported by the Edge Functions.
--
-- The Lab Lead / Tech Lead role is the existing coordinators table, which 0010
-- renames. Accounts, domain assignments and history keep working.
--
-- Additive: no existing row is changed or deleted and RLS stays enabled.
-- Safe to run more than once. Apply BEFORE deploying the Edge Functions.
-- Requires 0007 and 0008.
--
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Payments
-- ---------------------------------------------------------------------
alter table public.payments drop constraint if exists payments_payment_status_check;
alter table public.payments
add constraint payments_payment_status_check check (
    payment_status in (
      'pending',
      'under_review',
      'correction_requested',
      'approved',
      'rejected'
    )
  );

alter table public.payments
  -- When the current evidence was submitted (null on rows older than this
  -- migration: use created_at).
  add column if not exists submitted_at timestamptz,
  -- Set when an admin first opens the payment for verification.
  add column if not exists verification_started_at timestamptz,
  -- What the admin found in the bank / UPI records.
  add column if not exists received_amount numeric(10, 2),
  add column if not exists received_on date,
  add column if not exists receipt_confirmed_at timestamptz;
alter table public.payments alter column submitted_at set default now();

-- "abc 123" and "ABC123" are the same transaction. Existing data is never
-- changed: when it already holds such duplicates the index is skipped, and
-- decide_payment() still refuses to approve them.
do $$ begin
  if exists (
    select 1 from public.payments
    group by upper(regexp_replace(transaction_id, '\s', '', 'g'))
    having count(*) > 1
  ) then
    raise notice 'payments_transaction_id_normalized_key skipped: duplicate transaction IDs exist';
  else
    create unique index if not exists payments_transaction_id_normalized_key
      on public.payments (upper(regexp_replace(transaction_id, '\s', '', 'g')));
  end if;
end $$;

-- Round 1: ₹50 per registered member. Round 2: ₹800 per team.
create or replace function public.expected_payment_amount(p_team uuid, p_round smallint)
returns numeric language sql stable security definer set search_path = public as $$
  select case
    when p_round = 2 then 800
    else 50 * (select count(*) from public.team_members m where m.team_id = p_team)
  end::numeric;
$$;

create or replace function public.team_is_complete(p_team uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.teams t
    where t.id = p_team
      and t.team_size = (select count(*) from public.team_members m where m.team_id = t.id)
      and exists (select 1 from public.team_members m where m.team_id = t.id and m.member_number = 1)
  );
$$;

-- ---------------------------------------------------------------------
-- 2. Audit log: previous / new values, team reference, append-only
-- ---------------------------------------------------------------------
alter table public.audit_log
  add column if not exists previous_value jsonb,
  add column if not exists new_value jsonb,
  -- teams.id, without a foreign key so history survives.
  add column if not exists team_ref uuid,
  -- One sign-in entry per auth session.
  add column if not exists session_key text;
create unique index if not exists audit_log_session_key on public.audit_log (session_key);
create index if not exists audit_log_team_idx on public.audit_log (team_ref, created_at desc);
create index if not exists audit_log_entity_idx on public.audit_log (entity, entity_id, created_at desc);
create index if not exists audit_log_action_idx on public.audit_log (action, created_at desc);

create or replace function public.audit_log_append_only() returns trigger
language plpgsql as $$
begin
  -- Deleting an auth user sets actor_user_id to null; nothing else may change.
  if tg_op = 'UPDATE'
    and new.actor_user_id is null
    and to_jsonb(new) - 'actor_user_id' = to_jsonb(old) - 'actor_user_id'
  then
    return new;
  end if;
  raise exception 'AUDIT_LOG_IS_APPEND_ONLY';
end;
$$;
drop trigger if exists audit_log_append_only on public.audit_log;
create trigger audit_log_append_only before update or delete on public.audit_log
for each row execute function public.audit_log_append_only();
revoke update, delete, truncate on public.audit_log from service_role;

-- The function that changes a status names the acting admin for this
-- transaction; without one the change came from the team's own submission.
create or replace function public.set_audit_actor(p_actor uuid, p_email text) returns void
language sql set search_path = public as $$
  select set_config('app.actor_id', coalesce(p_actor::text, ''), true),
         set_config('app.actor_email', coalesce(p_email, ''), true);
$$;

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
    case when v_actor is null then 'system' else 'admin' end,
    p_action, p_entity, p_entity_id::text, p_team, p_previous, p_new, p_details
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Status guards + history
-- ---------------------------------------------------------------------
create or replace function public.guard_payment_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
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
drop trigger if exists payments_guard_status on public.payments;
create trigger payments_guard_status before update on public.payments
for each row execute function public.guard_payment_status();

create or replace function public.log_payment_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_code text := (select team_id from public.teams where id = new.team_id);
  v_reason_code text := nullif(current_setting('app.reason_code', true), '');
begin
  if tg_op = 'UPDATE' and new.payment_status = old.payment_status then return new; end if;
  perform public.write_status_audit(
    case
      when tg_op = 'INSERT' then 'payment_submitted'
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
      'reason', new.rejection_reason, 'reason_code', v_reason_code,
      'submitted_at', coalesce(new.submitted_at, new.created_at)))
  );
  return new;
end;
$$;
drop trigger if exists payments_log_status on public.payments;
create trigger payments_log_status after insert or update on public.payments
for each row execute function public.log_payment_status();

create or replace function public.guard_registration_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.registration_status is not distinct from old.registration_status then return new; end if;
  if old.registration_status = 'confirmed' then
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
drop trigger if exists teams_guard_registration_status on public.teams;
create trigger teams_guard_registration_status before update of registration_status on public.teams
for each row execute function public.guard_registration_status();

-- ---------------------------------------------------------------------
-- 4. Atomic payment functions (service role only)
-- ---------------------------------------------------------------------
-- Approve, reject or ask for corrected evidence. The row lock makes a second,
-- simultaneous decision fail with PAYMENT_FINALIZED.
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
begin
  if not exists (select 1 from public.admin_users a where a.user_id = p_actor) then
    raise exception 'ADMIN_REQUIRED';
  end if;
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

-- Replace the evidence of a payment that was rejected or needs correction.
-- Returns the replaced payment's id, or null when it cannot be replaced.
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
    verification_started_at = null,
    rejection_reason = null, reviewed_by = null, reviewed_at = null,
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

-- Bytes per private bucket, for the operations dashboard.
create or replace function public.storage_usage()
returns table (bucket text, files bigint, bytes bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if to_regclass('storage.objects') is null then return; end if;
  return query execute
    'select b.id::text, count(o.id), coalesce(sum((o.metadata->>''size'')::bigint), 0)::bigint
     from storage.buckets b left join storage.objects o on o.bucket_id = b.id
     group by b.id order by b.id';
end;
$$;

-- ---------------------------------------------------------------------
-- 5. PPT submissions and evaluation (one row per team)
-- ---------------------------------------------------------------------
create table if not exists public.ppt_submissions (
  team_id uuid primary key references public.teams (id) on delete cascade,
  file_path text,
  file_name text,
  file_size bigint,
  -- A link shared by the team, when no file was uploaded.
  external_url text check (external_url is null or external_url ~ '^https://'),
  submitted_at timestamptz not null default now(),
  recorded_by uuid references auth.users (id) on delete set null,
  recorded_by_email text,
  evaluation_status text not null default 'not_started' check (
    evaluation_status in ('not_started', 'in_review', 'completed')
  ),
  score smallint check (score between 0 and 100),
  recommended boolean,
  -- Confidential: only admins and the leads of the team's domain.
  evaluation_notes text,
  evaluated_by uuid references auth.users (id) on delete set null,
  evaluated_by_email text,
  evaluated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ppt_submissions_source check (file_path is not null or external_url is not null),
  constraint ppt_submissions_completed check (
    evaluation_status <> 'completed' or (score is not null and recommended is not null)
  )
);
create index if not exists ppt_submissions_status_idx on public.ppt_submissions (evaluation_status);
drop trigger if exists ppt_submissions_set_updated_at on public.ppt_submissions;
create trigger ppt_submissions_set_updated_at before update on public.ppt_submissions
for each row execute function public.set_updated_at();

insert into storage.buckets (id, name, public)
values ('ppt-submissions', 'ppt-submissions', false) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 6. Technical events
-- ---------------------------------------------------------------------
create table if not exists public.system_events (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  level text not null check (level in ('warning', 'error')),
  message text not null,
  status_code smallint,
  created_at timestamptz not null default now()
);
create index if not exists system_events_created_idx on public.system_events (created_at desc);

-- ---------------------------------------------------------------------
-- 7. Correction emails
-- ---------------------------------------------------------------------
alter table public.email_logs drop constraint if exists email_logs_email_type_check;
alter table public.email_logs
add constraint email_logs_email_type_check check (
    email_type in (
      'registration_confirmation',
      'payment_approved',
      'payment_rejected',
      'payment_correction_requested',
      'test'
    )
  );

-- ---------------------------------------------------------------------
-- 8. Row Level Security and privileges
-- Browsers can only read, and only as an admin. Every write goes through an
-- Edge Function that checks the caller's role.
-- ---------------------------------------------------------------------
alter table public.ppt_submissions enable row level security;
alter table public.system_events enable row level security;
revoke all on public.ppt_submissions, public.system_events from anon, authenticated;
grant select on public.ppt_submissions, public.system_events to authenticated;
drop policy if exists "admins read ppt_submissions" on public.ppt_submissions;
create policy "admins read ppt_submissions" on public.ppt_submissions for
select to authenticated using (public.is_admin());
drop policy if exists "admins read system_events" on public.system_events;
create policy "admins read system_events" on public.system_events for
select to authenticated using (public.is_admin());
grant select, insert, update, delete on public.ppt_submissions, public.system_events to service_role;

revoke insert, update, delete, truncate
on public.teams, public.team_members, public.payments, public.email_events
from anon, authenticated;

do $$
declare f text;
begin
  foreach f in array array [
    'public.expected_payment_amount(uuid, smallint)',
    'public.team_is_complete(uuid)',
    'public.set_audit_actor(uuid, text)',
    'public.write_status_audit(text, text, uuid, uuid, jsonb, jsonb, jsonb)',
    'public.decide_payment(uuid, text, uuid, text, text, text, numeric, date)',
    'public.resubmit_payment(uuid, smallint, text, text)',
    'public.storage_usage()'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
