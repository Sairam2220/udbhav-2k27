-- =====================================================================
-- UDBHAV 2K27 — one team per student, one team per name
--
-- 1. A team name can be used once. Capital letters and extra spaces make no
--    difference: "Code  Warriors" is the same name as "code warriors".
-- 2. A student can be in one team. The same student is recognised by the
--    registration number within a college, or by the email address. Capital
--    letters, spaces, dashes and slashes make no difference.
-- 3. registration_conflicts(): the same two checks before a team pays.
--
-- The rules hold for every way of saving a team, and two registrations sent at
-- the same moment cannot both pass. They apply to new teams and to changed
-- names or students only.
--
-- No existing row is changed, and existing teams that already clash do not stop
-- this migration: they stay as they are. Safe to run more than once. Apply
-- after 0014 and before deploying the submit-registration function.
-- To undo everything, run the lines between the marks without the "--":
-- [undo]
--   drop trigger if exists teams_name_once on public.teams;
--   drop trigger if exists team_members_student_once on public.team_members;
--   drop trigger if exists team_members_student_once_update on public.team_members;
--   drop function if exists public.check_team_name_once();
--   drop function if exists public.check_student_once();
--   drop function if exists public.registration_conflicts(text, jsonb);
--   drop function if exists public.student_conflict(uuid, text, text, text, text);
--   drop index if exists public.teams_name_key_idx;
--   drop index if exists public.team_members_student_key_idx;
--   drop index if exists public.team_members_email_key_idx;
--   drop function if exists public.team_name_key(text);
--   drop function if exists public.student_key(text, text, text);
--   drop function if exists public.student_email_key(text);
-- [/undo]
--
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================

-- 1. How names and students are compared ----------------------------------
create or replace function public.team_name_key(p_name text)
returns text language sql immutable parallel safe set search_path = '' as $$
  -- NFKC also turns look-alike spaces and full-width letters into normal ones.
  select lower(btrim(regexp_replace(
    regexp_replace(normalize(p_name, NFKC), '[\u200B-\u200F\u2060\uFEFF]', '', 'g'),
    '\s+', ' ', 'g')));
$$;

create or replace function public.student_email_key(p_email text)
returns text language sql immutable parallel safe set search_path = '' as $$
  select lower(btrim(p_email));
$$;

-- Registration numbers are only unique within a college.
create or replace function public.student_key(
  p_registration_number text, p_college_type text, p_college_name text
) returns text language sql immutable parallel safe set search_path = '' as $$
  with plain as (
    select
      lower(regexp_replace(normalize(p_registration_number, NFKC), '[[:space:][:punct:]]', '', 'g')) as number,
      lower(regexp_replace(normalize(coalesce(p_college_name, ''), NFKC), '[[:space:][:punct:]]', '', 'g')) as college
  )
  select case
      -- An SRKR student who chose "Other" is still an SRKR student.
      when p_college_type = 'SRKR' or college ~ 'srkr|sagiramakrishnamraju' then 'srkr'
      else college
    end || '|' || coalesce(nullif(number, ''), lower(btrim(p_registration_number)))
  from plain;
$$;

create index if not exists teams_name_key_idx
  on public.teams (public.team_name_key(team_name));
create index if not exists team_members_student_key_idx
  on public.team_members (public.student_key(registration_number, college_type, college_name));
create index if not exists team_members_email_key_idx
  on public.team_members (public.student_email_key(email));

-- 2. Team names -------------------------------------------------------------
create or replace function public.check_team_name_once()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_key text := public.team_name_key(new.team_name);
begin
  if tg_op = 'UPDATE' and public.team_name_key(old.team_name) = v_key then
    return new;
  end if;
  -- A second team with this name waits here until the first one is saved.
  perform pg_advisory_xact_lock(hashtextextended('team-name|' || v_key, 0));
  if exists (
    select 1 from public.teams
    where public.team_name_key(team_name) = v_key and id <> new.id
  ) then
    raise exception 'TEAM_NAME_TAKEN';
  end if;
  return new;
end;
$$;
drop trigger if exists teams_name_once on public.teams;
create trigger teams_name_once before insert or update of team_name on public.teams
for each row execute function public.check_team_name_once();

-- 3. Students ---------------------------------------------------------------
-- What is already used in another team, or null: the form field to correct.
create or replace function public.student_conflict(
  p_team uuid, p_registration_number text, p_email text,
  p_college_type text, p_college_name text
) returns text language sql volatile security definer set search_path = public as $$
  select case
    when exists (
      select 1 from public.team_members m
      where public.student_key(m.registration_number, m.college_type, m.college_name)
          = public.student_key(p_registration_number, p_college_type, p_college_name)
        and m.team_id is distinct from p_team
    ) then 'registrationNumber'
    when exists (
      select 1 from public.team_members m
      where public.student_email_key(m.email) = public.student_email_key(p_email)
        and m.team_id is distinct from p_team
    ) then 'email'
  end;
$$;

create or replace function public.check_student_once()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_ids uuid[];
  v_key text;
  v_conflicts jsonb;
begin
  if tg_op = 'INSERT' then
    select array_agg(id) into v_ids from new_rows;
  else
    select array_agg(n.id) into v_ids
    from new_rows n join old_rows o on o.id = n.id
    where n.team_id <> o.team_id
      or public.student_email_key(n.email) <> public.student_email_key(o.email)
      or public.student_key(n.registration_number, n.college_type, n.college_name)
        <> public.student_key(o.registration_number, o.college_type, o.college_name);
  end if;
  if v_ids is null then return null; end if;

  -- Another team with one of these students waits here until this one is saved.
  -- Always in the same order, so two teams cannot wait for each other.
  for v_key in
    select k from public.team_members m
    cross join lateral (values
      ('email|' || public.student_email_key(m.email)),
      ('number|' || public.student_key(m.registration_number, m.college_type, m.college_name))
    ) as keys (k)
    where m.id = any (v_ids)
    group by k order by k collate "C"
  loop
    perform pg_advisory_xact_lock(hashtextextended('student|' || v_key, 0));
  end loop;

  select jsonb_agg(
    jsonb_build_object('memberNumber', c.member_number, 'field', c.field)
    order by c.member_number
  ) into v_conflicts
  from (
    select m.member_number, public.student_conflict(
      m.team_id, m.registration_number, m.email, m.college_type, m.college_name
    ) as field
    from public.team_members m where m.id = any (v_ids)
  ) c
  where c.field is not null;
  if v_conflicts is not null then
    raise exception 'STUDENT_ALREADY_REGISTERED' using detail = v_conflicts::text;
  end if;
  return null;
end;
$$;
drop trigger if exists team_members_student_once on public.team_members;
create trigger team_members_student_once after insert on public.team_members
referencing new table as new_rows
for each statement execute function public.check_student_once();
drop trigger if exists team_members_student_once_update on public.team_members;
create trigger team_members_student_once_update after update on public.team_members
referencing old table as old_rows new table as new_rows
for each statement execute function public.check_student_once();

-- 4. The same checks before a team pays ---------------------------------------
create or replace function public.registration_conflicts(p_team_name text, p_members jsonb)
returns jsonb language sql volatile security definer set search_path = public as $$
  select jsonb_build_object(
    'teamNameTaken', exists (
      select 1 from public.teams
      where public.team_name_key(team_name) = public.team_name_key(p_team_name)
    ),
    'members', coalesce((
      select jsonb_agg(
        jsonb_build_object('memberNumber', c.number, 'field', c.field) order by c.number
      )
      from (
        select (m ->> 'memberNumber')::integer as number, public.student_conflict(
          null, m ->> 'registrationNumber', m ->> 'email',
          m ->> 'collegeType', m ->> 'collegeName'
        ) as field
        from jsonb_array_elements(p_members) m
      ) c
      where c.field is not null
    ), '[]'::jsonb)
  );
$$;

-- For the server only: they would tell anyone who is registered.
revoke all on function
  public.team_name_key(text),
  public.student_email_key(text),
  public.student_key(text, text, text),
  public.student_conflict(uuid, text, text, text, text),
  public.registration_conflicts(text, jsonb),
  public.check_team_name_once(),
  public.check_student_once()
from public, anon, authenticated;
grant execute on function
  public.team_name_key(text),
  public.student_email_key(text),
  public.student_key(text, text, text),
  public.registration_conflicts(text, jsonb)
to service_role;
