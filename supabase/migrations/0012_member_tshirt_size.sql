-- =====================================================================
-- UDBHAV 2K27 — T-shirt size of every participant
--
-- 1. team_members.tshirt_size: one size per member. It stays empty for teams
--    that registered before this change; no existing row is modified. The
--    submit-registration function requires it for every member of a new team.
-- 2. register_team saves it with the rest of the member. Everything else in
--    the function is the same as in 0002, and so are its permissions.
--
-- Safe to run more than once. Apply after 0011 and BEFORE deploying the Edge
-- Functions, which read and write the new column.
--
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================

alter table public.team_members add column if not exists tshirt_size text;

alter table public.team_members
drop constraint if exists team_members_tshirt_size_check;
alter table public.team_members
add constraint team_members_tshirt_size_check check (
  tshirt_size in ('XS', 'S', 'M', 'L', 'XL', 'XXL (2XL)', '3XL', '4XL', '5XL')
);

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
