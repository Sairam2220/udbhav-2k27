-- =====================================================================
-- UDBHAV 2K27 — Registration System Schema
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================
-- Extensions ------------------------------------------------------------
create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Admin allow-list
-- Only users listed here are recognised as admins. Rows are inserted
-- manually by the project owner (SQL editor / service role). Users can
-- never insert into this table via the API (RLS + no public policies).
-- ---------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Teams
-- ---------------------------------------------------------------------
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  team_id text not null unique check (team_id ~ '^UDB27-T-[0-9]{4,}$'),
  team_name text not null check (char_length(trim(team_name)) between 2 and 60),
  team_size smallint not null check (team_size in (4, 5, 6)),
  first_year_team boolean not null default false,
  domain_id text not null check (domain_id in ('aiml', 'cyber', 'iot', 'web', 'hma')),
  problem_statement_id text not null check (char_length(trim(problem_statement_id)) > 0),
  registration_status text not null default 'pending_payment' check (
    registration_status in ('pending_payment', 'confirmed', 'rejected')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists teams_domain_idx on public.teams (domain_id);
create index if not exists teams_status_idx on public.teams (registration_status);
create index if not exists teams_created_idx on public.teams (created_at desc);
create index if not exists teams_name_idx on public.teams (lower(team_name));

-- ---------------------------------------------------------------------
-- Team members
-- member_number 1 = AVENGER-1 (Team Leader) — the ONLY member that may
-- carry mobile numbers. 2..6 MUST have NULL mobile fields (enforced by
-- CHECK constraint below).
-- ---------------------------------------------------------------------
create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  member_number smallint not null check (member_number between 1 and 6),
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  year_of_study text not null check (
    year_of_study in ('1st Year', '2nd Year', '3rd Year', '4th Year')
  ),
  branch text not null check (char_length(trim(branch)) > 0),
  registration_number text not null check (char_length(trim(registration_number)) > 0),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$'),
  college_type text not null check (college_type in ('SRKR', 'Other')),
  college_name text,
  whatsapp_mobile_number text,
  alternate_mobile_number text,
  created_at timestamptz not null default now(),
  unique (team_id, member_number),
  -- Mobile numbers are allowed for AVENGER-1 only.
  constraint member_mobile_leader_only check (
    (member_number = 1)
    or (whatsapp_mobile_number is null and alternate_mobile_number is null)
  ),
  -- Leader (AVENGER-1) must always supply both mobile numbers.
  constraint member_leader_mobile_required check (
    member_number <> 1
    or (
      whatsapp_mobile_number is not null
      and char_length(trim(whatsapp_mobile_number)) >= 10
      and alternate_mobile_number is not null
      and char_length(trim(alternate_mobile_number)) >= 10
    )
  ),
  -- College name only when college_type = 'Other'
  constraint member_college_name_conditional check (
    (
      college_type = 'SRKR'
      and (college_name is null or college_name = '')
    )
    or (
      college_type = 'Other'
      and college_name is not null
      and char_length(trim(college_name)) > 0
    )
  )
);
create index if not exists team_members_team_idx on public.team_members (team_id);

-- ---------------------------------------------------------------------
-- Payments (one per team)
-- ---------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  transaction_id text not null check (char_length(trim(transaction_id)) between 4 and 80),
  screenshot_path text,
  amount numeric(10, 2) check (amount is null or amount >= 0),
  payment_status text not null default 'pending' check (
    payment_status in ('pending', 'under_review', 'approved', 'rejected')
  ),
  rejection_reason text,
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- One payment record per team; duplicate transaction IDs rejected.
  unique (team_id),
  unique (transaction_id)
);
create index if not exists payments_status_idx on public.payments (payment_status);

-- ---------------------------------------------------------------------
-- Email automation idempotency (n8n)
-- One row per (team, event) so the same notification is never sent twice.
-- ---------------------------------------------------------------------
create table if not exists public.email_events (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  event_key text not null,
  sent_at timestamptz not null default now(),
  unique (team_id, event_key)
);

-- ---------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists teams_set_updated_at on public.teams;
create trigger teams_set_updated_at before
update on public.teams for each row execute function public.set_updated_at();
drop trigger if exists payments_set_updated_at on public.payments;
create trigger payments_set_updated_at before
update on public.payments for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Team-size member count enforcement (a team must have exactly
-- team_size rows in team_members, validated at commit time).
-- ---------------------------------------------------------------------
create or replace function public.check_team_member_count() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_team_size smallint;
  v_count integer;
begin
  select team_size into v_team_size from public.teams where id = new.team_id;
  select count(*) into v_count from public.team_members where team_id = new.team_id;
  if v_team_size is not null and v_count <> v_team_size then
    raise exception 'TEAM_MEMBER_COUNT_MISMATCH: expected % members, found %', v_team_size, v_count;
  end if;
  return new;
end;
$$;

drop trigger if exists team_members_check_count on public.team_members;
create constraint trigger team_members_check_count
after insert or delete or update of member_number on public.team_members
deferrable initially deferred
for each row execute function public.check_team_member_count();

-- ---------------------------------------------------------------------
-- First-year team enforcement: every member of a first_year_team must
-- be in the 1st Year (enforced when the team is updated/checked).
-- ---------------------------------------------------------------------
create or replace function public.check_first_year_team() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_first_year boolean;
  v_bad integer;
begin
  select first_year_team into v_first_year from public.teams where id = new.team_id;
  if v_first_year then
    select count(*) into v_bad from public.team_members
      where team_id = new.team_id and year_of_study <> '1st Year';
    if v_bad > 0 then
      raise exception 'FIRST_YEAR_TEAM_INVALID: every member must be in 1st Year';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists team_members_check_first_year on public.team_members;
create constraint trigger team_members_check_first_year
after insert or update of year_of_study on public.team_members
deferrable initially deferred
for each row execute function public.check_first_year_team();

-- ---------------------------------------------------------------------
-- Admin helper
-- ---------------------------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
select exists (
  select 1 from public.admin_users a where a.user_id = auth.uid()
);
$$;

-- ---------------------------------------------------------------------
-- Atomic registration RPC (called by the submit-registration Edge
-- Function with the service role; NOT exposed to anon/authenticated).
-- Creates team + members + payment and generates a collision-safe Team ID
-- using a database-level unique constraint + sequence.
-- ---------------------------------------------------------------------
create sequence if not exists public.team_id_seq start 1001;

create or replace function public.register_team(
  p_team_name text,
  p_team_size smallint,
  p_first_year_team boolean,
  p_domain_id text,
  p_problem_statement_id text,
  p_members jsonb,
  p_transaction_id text,
  p_screenshot_path text,
  p_amount numeric
) returns table (team_row_id uuid, team_code text)
language plpgsql security definer set search_path = public as $$
declare
  v_team_row_id uuid;
  v_team_code text;
  v_seq bigint;
  v_attempt integer := 0;
begin
  -- Collision-safe Team ID: sequence + retry on unique violation.
  loop
    v_attempt := v_attempt + 1;
    v_seq := nextval('public.team_id_seq');
    v_team_code := 'UDB27-T-' || lpad(v_seq::text, 4, '0');
    begin
      insert into public.teams (team_id, team_name, team_size, first_year_team, domain_id, problem_statement_id)
      values (v_team_code, trim(p_team_name), p_team_size, p_first_year_team, p_domain_id, upper(trim(p_problem_statement_id)))
      returning id into v_team_row_id;
      exit;
    exception when unique_violation then
      if v_attempt >= 8 then
        raise exception 'TEAM_ID_GENERATION_FAILED';
      end if;
    end;
  end loop;

  insert into public.team_members (
    team_id, member_number, full_name, year_of_study, branch,
    registration_number, email, college_type, college_name,
    whatsapp_mobile_number, alternate_mobile_number
  )
  select
    v_team_row_id,
    (m->>'memberNumber')::smallint,
    trim(m->>'fullName'),
    m->>'yearOfStudy',
    m->>'branch',
    trim(m->>'registrationNumber'),
    lower(trim(m->>'email')),
    m->>'collegeType',
    case when m->>'collegeType' = 'Other' then trim(m->>'collegeName') else null end,
    case when (m->>'memberNumber')::int = 1 then nullif(trim(coalesce(m->>'whatsappMobileNumber','')), '') else null end,
    case when (m->>'memberNumber')::int = 1 then nullif(trim(coalesce(m->>'alternateMobileNumber','')), '') else null end
  from jsonb_array_elements(p_members) as m;

  insert into public.payments (team_id, transaction_id, screenshot_path, amount, payment_status)
  values (v_team_row_id, trim(p_transaction_id), p_screenshot_path, p_amount, 'under_review');

  -- Verify member count matches team size.
  if (select count(*) from public.team_members where team_id = v_team_row_id) <> p_team_size then
    raise exception 'TEAM_MEMBER_COUNT_MISMATCH';
  end if;

  return query select v_team_row_id, v_team_code;
end;
$$;

-- Only the service role (Edge Functions) should call register_team.
revoke all on function public.register_team(text, smallint, boolean, text, text, jsonb, text, text, numeric) from public;
revoke all on function public.register_team(text, smallint, boolean, text, text, jsonb, text, text, numeric) from anon;
revoke all on function public.register_team(text, smallint, boolean, text, text, jsonb, text, text, numeric) from authenticated;
revoke all on sequence public.team_id_seq from anon, authenticated;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.payments enable row level security;
alter table public.admin_users enable row level security;
alter table public.email_events enable row level security;

-- admin_users: no public access at all. Admins may read only their OWN row
-- (used by the dashboard to confirm allow-list membership). Insert/update/
-- delete are never granted to anon/authenticated — rows are added manually
-- via the SQL editor / service role only.
revoke all on public.admin_users from anon, authenticated;
grant select on public.admin_users to authenticated;
drop policy if exists "admins read own row" on public.admin_users;
create policy "admins read own row" on public.admin_users for
select to authenticated using (user_id = auth.uid());

-- teams: admins can read everything. No anon/authenticated insert/update/delete.
-- Public registrations happen through the Edge Function (service role).
drop policy if exists "admins read teams" on public.teams;
create policy "admins read teams" on public.teams for
select to authenticated using (public.is_admin());

-- team_members: admins only.
drop policy if exists "admins read team_members" on public.team_members;
create policy "admins read team_members" on public.team_members for
select to authenticated using (public.is_admin());

-- payments: admins only for select. Status changes go via Edge Function
-- (service role), so no direct client write policies.
drop policy if exists "admins read payments" on public.payments;
create policy "admins read payments" on public.payments for
select to authenticated using (public.is_admin());

-- email_events: admins only read; writes via service role only.
drop policy if exists "admins read email_events" on public.email_events;
create policy "admins read email_events" on public.email_events for
select to authenticated using (public.is_admin());

-- =====================================================================
-- Private Storage bucket for payment screenshots
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('payment-screenshots', 'payment-screenshots', false)
on conflict (id) do nothing;

-- No storage.objects policies for anon/authenticated are created: the bucket
-- is private and only the service role (Edge Function) can upload/read it.
-- Admins view screenshots through short-lived signed URLs created server-side.
