-- =====================================================================
-- UDBHAV 2K27 — PPT submission by the teams themselves
--
-- ppt_submissions (0009) stays the one row per team that is evaluated. New:
-- 1. ppt_submissions.drive_file_id: the file in the organisers' Google Drive.
--    The older columns (private storage file or link) keep working.
-- 2. ppt_submission_versions: every PPT a team sent, with the name and domain
--    it had then. Replacing a PPT keeps the earlier one here.
-- 3. homepage_feature: the four admin settings. Everything is off by default
--    and there is no deadline until an admin sets one.
-- 4. submit_team_ppt(): saves a submission. It checks the settings and the
--    Round 1 payment again while holding locks, so a decision or a double
--    click at the same moment cannot slip past.
--
-- No existing row is changed. Safe to run more than once. Apply after 0013 and
-- before deploying the Edge Functions of this version.
-- To undo everything, run the lines between the marks without the "--". Export
-- ppt_submission_versions first: it is the only list of the Drive file IDs.
-- [undo]
--   drop function if exists public.submit_team_ppt(text, text, text, bigint);
--   drop trigger if exists ppt_submissions_replaced on public.ppt_submissions;
--   drop function if exists public.mark_ppt_replaced();
--   drop table if exists public.ppt_submission_versions;
--   alter table public.ppt_submissions drop constraint if exists ppt_submissions_source;
--   alter table public.ppt_submissions add constraint ppt_submissions_source
--     check (file_path is not null or external_url is not null) not valid;
--   alter table public.ppt_submissions drop column if exists drive_file_id;
--   alter table public.homepage_feature
--     drop column if exists ppt_submission_visible,
--     drop column if exists ppt_submission_open,
--     drop column if exists ppt_submission_deadline,
--     drop column if exists ppt_resubmission_allowed,
--     drop column if exists ppt_drive_folder_id;
-- [/undo]
--
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================

alter table public.homepage_feature
add column if not exists ppt_submission_visible boolean not null default false,
add column if not exists ppt_submission_open boolean not null default false,
add column if not exists ppt_submission_deadline timestamptz,
add column if not exists ppt_resubmission_allowed boolean not null default false,
add column if not exists ppt_drive_folder_id text;

alter table public.ppt_submissions add column if not exists drive_file_id text;
alter table public.ppt_submissions drop constraint if exists ppt_submissions_source;
alter table public.ppt_submissions
add constraint ppt_submissions_source check (
  file_path is not null or external_url is not null or drive_file_id is not null
);

create table if not exists public.ppt_submission_versions (
  id uuid primary key default gen_random_uuid(),
  team_ref uuid not null references public.teams (id) on delete cascade,
  version integer not null check (version > 0),
  -- As they were when the PPT was sent.
  team_id text not null,
  team_name text not null,
  domain_id text not null,
  drive_file_id text unique,
  -- Only for an older PPT that an organiser had recorded.
  file_path text,
  external_url text,
  file_name text,
  file_size bigint,
  status text not null default 'submitted' check (status in ('submitted', 'replaced')),
  submitted_at timestamptz not null default now(),
  replaced_at timestamptz,
  unique (team_ref, version)
);
create unique index if not exists ppt_submission_versions_current_key
  on public.ppt_submission_versions (team_ref) where status = 'submitted';

alter table public.ppt_submission_versions enable row level security;
revoke all on public.ppt_submission_versions from anon, authenticated;
grant select on public.ppt_submission_versions to authenticated;
grant select, insert, update, delete on public.ppt_submission_versions to service_role;
drop policy if exists "admins read ppt_submission_versions" on public.ppt_submission_versions;
create policy "admins read ppt_submission_versions" on public.ppt_submission_versions
for select to authenticated using (public.is_admin());

-- Whoever replaces a team's PPT, the earlier version is marked as replaced.
create or replace function public.mark_ppt_replaced() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.ppt_submission_versions
  set status = 'replaced', replaced_at = now()
  where drive_file_id = old.drive_file_id and status = 'submitted';
  return null;
end;
$$;
revoke all on function public.mark_ppt_replaced() from public, anon, authenticated;
drop trigger if exists ppt_submissions_replaced on public.ppt_submissions;
create trigger ppt_submissions_replaced after update on public.ppt_submissions
for each row when (
  old.drive_file_id is not null
  and new.drive_file_id is distinct from old.drive_file_id
)
execute function public.mark_ppt_replaced();

create or replace function public.submit_team_ppt(
  p_team_code text, p_drive_file_id text, p_file_name text, p_file_size bigint
) returns integer language plpgsql security definer set search_path = public as $$
declare
  v_set public.homepage_feature%rowtype;
  v_team public.teams%rowtype;
  v_old public.ppt_submissions%rowtype;
  v_payment text;
  v_version integer;
begin
  select * into v_set from public.homepage_feature where id = 1 for share;
  if not coalesce(v_set.ppt_submission_visible, false) then
    raise exception 'PPT_HIDDEN';
  end if;
  if not v_set.ppt_submission_open
    or v_set.ppt_submission_deadline <= clock_timestamp() then
    raise exception 'PPT_CLOSED';
  end if;

  -- Payment, team, then PPT: the same order as decide_payment(). The team row
  -- also makes two submissions of one team wait for each other.
  select p.payment_status into v_payment
  from public.payments p join public.teams t on t.id = p.team_id
  where t.team_id = p_team_code and p.round = 1
  for share of p;
  select * into v_team from public.teams where team_id = p_team_code for update;
  if v_team.id is null then raise exception 'TEAM_NOT_FOUND'; end if;
  if v_payment is distinct from 'approved' then
    raise exception 'PAYMENT_NOT_APPROVED';
  end if;

  select * into v_old from public.ppt_submissions
  where team_id = v_team.id for update;
  if v_old.team_id is not null then
    if not v_set.ppt_resubmission_allowed then
      raise exception 'PPT_ALREADY_SUBMITTED';
    end if;
    -- A reviewer must not find a different file halfway through.
    if v_old.evaluation_status <> 'not_started' or v_team.shortlisted_at is not null then
      raise exception 'PPT_IN_EVALUATION';
    end if;
  end if;

  select coalesce(max(version), 0) into v_version
  from public.ppt_submission_versions where team_ref = v_team.id;
  if v_old.team_id is not null and v_old.drive_file_id is null then
    v_version := v_version + 1;
    insert into public.ppt_submission_versions (
      team_ref, version, team_id, team_name, domain_id, file_path, external_url,
      file_name, file_size, status, submitted_at, replaced_at
    ) values (
      v_team.id, v_version, v_team.team_id, v_team.team_name, v_team.domain_id,
      v_old.file_path, v_old.external_url, v_old.file_name, v_old.file_size,
      'replaced', v_old.submitted_at, now()
    );
  end if;
  v_version := v_version + 1;

  insert into public.ppt_submissions (
    team_id, drive_file_id, file_name, file_size, submitted_at
  ) values (v_team.id, p_drive_file_id, p_file_name, p_file_size, now())
  on conflict (team_id) do update set
    drive_file_id = excluded.drive_file_id, file_name = excluded.file_name,
    file_size = excluded.file_size, submitted_at = excluded.submitted_at,
    file_path = null, external_url = null,
    recorded_by = null, recorded_by_email = null;
  insert into public.ppt_submission_versions (
    team_ref, version, team_id, team_name, domain_id, drive_file_id, file_name, file_size
  ) values (
    v_team.id, v_version, v_team.team_id, v_team.team_name, v_team.domain_id,
    p_drive_file_id, p_file_name, p_file_size
  );
  insert into public.audit_log (
    actor_role, action, entity, entity_id, team_ref, new_value, details
  ) values (
    'system', case when v_old.team_id is null then 'ppt_submitted' else 'ppt_resubmitted' end,
    'ppt_submissions', v_team.id::text, v_team.id,
    jsonb_build_object('file', p_file_name, 'version', v_version),
    jsonb_build_object('team_id', v_team.team_id)
  );
  return v_version;
end;
$$;
revoke all on function public.submit_team_ppt(text, text, text, bigint)
  from public, anon, authenticated;
grant execute on function public.submit_team_ppt(text, text, text, bigint) to service_role;
