-- =====================================================================
-- UDBHAV 2K27 — payment corrections, and Team IDs from 1000
--
-- 1. Team IDs: the next ID is the lowest free number from UDB27-T-1000.
--    * An ID of an existing team is never given out, changed or overwritten: a
--      number that is in use is skipped.
--    * From now on every submitted team's ID is written to team_id_ledger and
--      stays used, even when the team is deleted later.
--    * An ID held by an open registration form is skipped. It becomes free again
--      when the form was not submitted within its 7 days.
--    * IDs are given out one at a time, so two teams cannot get the same one.
-- 2. Payments: only an admin can reject a payment, and that is final. For any
--    other mistake a correction is requested, and only then can the team send its
--    payment again. The same payment row is updated.
-- 3. homepage_feature.correction_phones: the phone numbers a team sees when its
--    payment needs a correction. An admin saves them in the Admin Panel.
-- 4. A new kind of email: a corrected payment is waiting for its verifier.
--
-- Team names are already unique (0015). No team, payment, ID or reservation is
-- changed by running this. Safe to run more than once. Apply after 0019 and before
-- deploying the functions.
--
-- Before running it, this read-only query shows the teams that already have a
-- number from 1000. They keep it, and the new IDs go around them:
--   select team_id, team_name, registration_status, created_at
--   from public.teams order by created_at;
--
-- To undo, run the lines between the marks without the "--", then run the
-- functions register_team (0012), decide_payment and resubmit_payment (0010) and
-- next_team_id (0002) again from those files. Before that, move team_id_seq past
-- the highest Team ID.
-- [undo]
--   drop trigger if exists teams_team_id_ledger on public.teams;
--   drop trigger if exists teams_team_id_fixed on public.teams;
--   drop function if exists public.record_team_id();
--   drop function if exists public.keep_team_id();
--   drop function if exists public.reserve_team_id(text, text, smallint, integer);
--   drop table if exists public.team_id_ledger;
--   alter table public.homepage_feature drop column if exists correction_phones;
--   alter table public.payments drop column if exists resubmitted_at;
-- [/undo]
--
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================

-- 1. Team IDs ---------------------------------------------------------------
create table if not exists public.team_id_ledger (
  team_id text primary key check (team_id ~ '^UDB27-T-[0-9]{4,}$'),
  issued_at timestamptz not null default now()
);
alter table public.team_id_ledger enable row level security;
revoke all on public.team_id_ledger from public, anon, authenticated;
grant select on public.team_id_ledger to service_role;
insert into public.team_id_ledger (team_id)
select team_id from public.teams on conflict do nothing;

create or replace function public.record_team_id()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.team_id_ledger (team_id) values (new.team_id) on conflict do nothing;
  return null;
end;
$$;
drop trigger if exists teams_team_id_ledger on public.teams;
create trigger teams_team_id_ledger after insert on public.teams
for each row execute function public.record_team_id();

create or replace function public.keep_team_id()
returns trigger language plpgsql set search_path = public as $$
begin
  raise exception 'TEAM_ID_FIXED';
end;
$$;
drop trigger if exists teams_team_id_fixed on public.teams;
create trigger teams_team_id_fixed before update of team_id on public.teams
for each row when (new.team_id is distinct from old.team_id)
execute function public.keep_team_id();

-- The lowest free Team ID. The lock is held until the caller's transaction ends,
-- so the next caller sees what this one saved.
create or replace function public.next_team_id()
returns text language plpgsql volatile security definer set search_path = public as $$
declare v_id text;
begin
  perform pg_advisory_xact_lock(hashtextextended('team-id', 0));
  with taken as (
    select l.team_id from public.team_id_ledger l
    union select t.team_id from public.teams t
    union select r.team_id from public.team_id_reservations r
    where r.used_at is null and r.expires_at > now()
  )
  select 'UDB27-T-' || n into v_id
  from generate_series(1000, 1000 + (select count(*) from taken)) n
  where not exists (select 1 from taken where taken.team_id = 'UDB27-T-' || n)
  order by n limit 1;
  -- What is left of an old form with this number, which no team has.
  delete from public.team_id_reservations where team_id = v_id;
  return v_id;
end;
$$;

-- Choose and hold the next Team ID in one step.
create or replace function public.reserve_team_id(
  p_claim_token text, p_team_name text, p_team_size smallint, p_hours integer
) returns text language plpgsql volatile security definer set search_path = public as $$
declare v_id text := public.next_team_id();
begin
  insert into public.team_id_reservations (team_id, claim_token, team_name, team_size, expires_at)
  values (v_id, p_claim_token, p_team_name, p_team_size, now() + make_interval(hours => p_hours));
  return v_id;
end;
$$;

-- As in 0012, with the Team ID from above.
create or replace function public.register_team(
    p_team_name text,
    p_team_size smallint,
    p_first_year_team boolean,
    p_domain_id text,
    p_problem_statement_id text,
    p_members jsonb,
    p_transaction_id text,
    p_screenshot_path text,
    p_amount numeric,
    p_claim_token text
  ) returns table (team_row_id uuid, team_code text) language plpgsql security definer
set search_path = public as $$
declare v_team_row_id uuid;
v_team_code text;
v_claim text;
v_reserved_team_id text;
begin
perform pg_advisory_xact_lock(hashtextextended('team-id', 0));
-- Validate & lock the reservation first, when a claim token is supplied.
if p_claim_token is not null
and char_length(trim(p_claim_token)) > 0 then
select r.team_id into v_reserved_team_id
from public.team_id_reservations r
where r.claim_token = p_claim_token
  and r.used_at is null
  and r.expires_at > now() for
update;
if v_reserved_team_id is null then raise exception 'TEAM_ID_RESERVATION_INVALID';
end if;
update public.team_id_reservations
set used_at = now()
where claim_token = p_claim_token;
v_claim := p_claim_token;
end if;
if v_reserved_team_id is not null
and exists (
  select 1
  from public.teams t
  where t.team_id = v_reserved_team_id
) then -- The reserved ID was somehow already taken: fall through to a fresh ID.
v_reserved_team_id := null;
end if;
-- The reserved ID, or the next free one. Team IDs are given out one at a time.
v_team_code := coalesce(v_reserved_team_id, public.next_team_id());
insert into public.teams (
    team_id,
    team_name,
    team_size,
    first_year_team,
    domain_id,
    problem_statement_id
  )
values (
    v_team_code,
    trim(p_team_name),
    p_team_size,
    p_first_year_team,
    p_domain_id,
    upper(trim(p_problem_statement_id))
  )
returning id into v_team_row_id;
insert into public.team_members (
    team_id,
    member_number,
    full_name,
    year_of_study,
    branch,
    registration_number,
    email,
    college_type,
    college_name,
    whatsapp_mobile_number,
    alternate_mobile_number,
    tshirt_size
  )
select v_team_row_id,
  (m->>'memberNumber')::smallint,
  trim(m->>'fullName'),
  m->>'yearOfStudy',
  m->>'branch',
  trim(m->>'registrationNumber'),
  lower(trim(m->>'email')),
  m->>'collegeType',
  case
    when m->>'collegeType' = 'Other' then trim(m->>'collegeName')
    else null
  end,
  case
    when (m->>'memberNumber')::int = 1 then nullif(
      trim(coalesce(m->>'whatsappMobileNumber', '')),
      ''
    )
    else null
  end,
  case
    when (m->>'memberNumber')::int = 1 then nullif(
      trim(coalesce(m->>'alternateMobileNumber', '')),
      ''
    )
    else null
  end,
  nullif(trim(coalesce(m->>'tshirtSize', '')), '')
from jsonb_array_elements(p_members) as m;
insert into public.payments (
    team_id,
    transaction_id,
    screenshot_path,
    amount,
    payment_status
  )
values (
    v_team_row_id,
    trim(p_transaction_id),
    p_screenshot_path,
    p_amount,
    'under_review'
  );
-- Verify member count matches team size.
if (
  select count(*)
  from public.team_members
  where team_id = v_team_row_id
) <> p_team_size then raise exception 'TEAM_MEMBER_COUNT_MISMATCH';
end if;
-- Silence unused-variable warning for the claim token.
perform v_claim;
return query
select v_team_row_id,
  v_team_code;
end;
$$;

-- 2. Payments ------------------------------------------------------------------
alter table public.payments
-- When the team sent its corrected payment; null for a first submission.
add column if not exists resubmitted_at timestamptz;

-- As in 0010, but only an admin can reject.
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
  -- A rejection is final for the team. Ordinary mistakes are corrections.
  if p_decision = 'rejected' and v_role <> 'admin' then raise exception 'REJECT_ADMIN_ONLY'; end if;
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

-- As in 0010, but only for a requested correction: a rejection is final.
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
    resubmitted_at = now(),
    verification_started_at = null, verification_started_by = null,
    verification_started_email = null,
    rejection_reason = null, reviewed_by = null, reviewed_by_email = null,
    reviewed_by_role = null, reviewed_at = null,
    received_amount = null, received_on = null, receipt_confirmed_at = null
  where team_id = p_team and round = p_round
    and payment_status = 'correction_requested'
  returning id into v_id;
  return v_id;
end;
$$;

-- 3. Phone numbers for corrections -----------------------------------------------
alter table public.homepage_feature
add column if not exists correction_phones text[] not null default '{}';
alter table public.homepage_feature
drop constraint if exists homepage_feature_correction_phones_check;
alter table public.homepage_feature
add constraint homepage_feature_correction_phones_check check (
  array_to_string(correction_phones, ',', '?') ~ '^([+]?[0-9]{10,13}(,[+]?[0-9]{10,13}){0,3})?$'
);

-- 4. Email log -----------------------------------------------------------------
alter table public.email_logs drop constraint if exists email_logs_email_type_check;
alter table public.email_logs
add constraint email_logs_email_type_check check (
  email_type in (
    'registration_confirmation',
    'payment_approved',
    'payment_rejected',
    'payment_correction_requested',
    'resubmission_notice',
    'verifier_invitation',
    'verifier_access_reset',
    'test'
  )
);

-- 5. Privileges: for the Edge Functions only ----------------------------------
do $$
declare f text;
begin
  foreach f in array array [
    'public.next_team_id()',
    'public.reserve_team_id(text, text, smallint, integer)',
    'public.decide_payment(uuid, text, uuid, text, text, text, numeric, date)',
    'public.resubmit_payment(uuid, smallint, text, text)',
    'public.register_team(text, smallint, boolean, text, text, jsonb, text, text, numeric, text)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
  foreach f in array array ['public.record_team_id()', 'public.keep_team_id()'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;
