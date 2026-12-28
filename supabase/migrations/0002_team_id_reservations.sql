-- =====================================================================
-- UDBHAV 2K27 — Team ID reservations & 1st Year year rule
-- Adds:
--   1. team_id_reservations: unique Team IDs reserved BEFORE final
--      submission (generated when Team Details are entered). Reservations
--      carry a random claim token so a reserved ID can only be used by the
--      team that reserved it. Internal row ids are never exposed.
--   2. register_team(p_claim_token): the atomic registration RPC now claims
--      a reservation (if one was supplied) and records the ID permanently.
--   3. Member year rule: every member of a 1st Year team must be in 1st
--      Year; otherwise no member may be in 1st Year.
-- =====================================================================
-- ---------------------------------------------------------------------
-- 1. Team ID reservations
-- ---------------------------------------------------------------------
create table if not exists public.team_id_reservations (
  team_id text primary key check (team_id ~ '^UDB27-T-[0-9]{4,}$'),
  claim_token text not null check (char_length(claim_token) >= 32),
  team_name text not null,
  team_size smallint not null check (team_size in (4, 5, 6)),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);
create index if not exists team_id_reservations_expires_idx on public.team_id_reservations (expires_at);
alter table public.team_id_reservations enable row level security;
-- No anon/authenticated policies: only Edge Functions (service role) touch
-- reservations. Admins may read them for troubleshooting.
drop policy if exists "admins read team_id_reservations" on public.team_id_reservations;
create policy "admins read team_id_reservations" on public.team_id_reservations for
select to authenticated using (public.is_admin());
revoke all on public.team_id_reservations
from anon,
  authenticated;
grant select on public.team_id_reservations to authenticated;
-- Allocate the next Team ID code (the caller still relies on the UNIQUE key
-- for collision safety). Service-role only.
create or replace function public.next_team_id() returns text language sql security definer
set search_path = public as $$
select 'UDB27-T-' || lpad(nextval('public.team_id_seq')::text, 4, '0');
$$;
revoke all on function public.next_team_id()
from public;
revoke all on function public.next_team_id()
from anon;
revoke all on function public.next_team_id()
from authenticated;
-- ---------------------------------------------------------------------
-- 2. Member year rule (also covers teams that are not flagged as 1st Year)
-- ---------------------------------------------------------------------
create or replace function public.check_team_year_rule() returns trigger language plpgsql security definer
set search_path = public as $$
declare v_leader_year text;
v_bad integer;
begin
-- The trigger fires on INSERT and all UPDATE events; guard for safety if it is
-- ever reused on other events.
if tg_op = 'DELETE' then return old; end if;
select year_of_study into v_leader_year
from public.team_members
where team_id = new.team_id
  and member_number = 1;
if v_leader_year is null then return new;
end if;
if v_leader_year = '1st Year' then
select count(*) into v_bad
from public.team_members
where team_id = new.team_id
  and year_of_study <> '1st Year';
if v_bad > 0 then raise exception 'FIRST_YEAR_TEAM_INVALID: every member must be in 1st Year';
end if;
else
select count(*) into v_bad
from public.team_members
where team_id = new.team_id
  and member_number > 1
  and year_of_study = '1st Year';
if v_bad > 0 then raise exception 'MEMBER_YEAR_INVALID: members must be in 2nd, 3rd or 4th Year';
end if;
end if;
return new;
end;
$$;
-- NOTE: PostgreSQL allows each trigger event (INSERT / UPDATE / DELETE)
-- only once in the event list, so `INSERT OR UPDATE OF year_of_study OR
-- UPDATE OF member_number` fails with "duplicate trigger events specified".
-- The equivalent valid form is ONE INSERT event plus ONE UPDATE event that
-- carries both columns in a single column list: `UPDATE OF a, b`.
-- The deferred constraint semantics are preserved (validated at COMMIT).
drop trigger if exists team_members_check_year_rule on public.team_members;
create constraint trigger team_members_check_year_rule
after insert or update of year_of_study, member_number on public.team_members
deferrable initially deferred
for each row execute function public.check_team_year_rule();
-- ---------------------------------------------------------------------
-- 3. Atomic registration RPC — now accepts a reserved Team ID claim.
--    The old 9-argument signature is kept for backwards compatibility
--    (it generates an ID itself); the new 10-argument signature is used
--    by the submit-registration Edge Function with the reserved Team ID.
-- ---------------------------------------------------------------------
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
v_seq bigint;
v_attempt integer := 0;
begin -- Validate & lock the reservation first, when a claim token is supplied.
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
if v_reserved_team_id is not null then v_team_code := v_reserved_team_id;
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
else -- Collision-safe Team ID: sequence + retry on unique violation.
loop v_attempt := v_attempt + 1;
v_seq := nextval('public.team_id_seq');
v_team_code := 'UDB27-T-' || lpad(v_seq::text, 4, '0');
begin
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
exit;
exception
when unique_violation then if v_attempt >= 8 then raise exception 'TEAM_ID_GENERATION_FAILED';
end if;
end;
end loop;
end if;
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
    alternate_mobile_number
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
  end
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
revoke all on function public.register_team(
  text,
  smallint,
  boolean,
  text,
  text,
  jsonb,
  text,
  text,
  numeric,
  text
)
from public;
revoke all on function public.register_team(
  text,
  smallint,
  boolean,
  text,
  text,
  jsonb,
  text,
  text,
  numeric,
  text
)
from anon;
revoke all on function public.register_team(
  text,
  smallint,
  boolean,
  text,
  text,
  jsonb,
  text,
  text,
  numeric,
  text
)
from authenticated;