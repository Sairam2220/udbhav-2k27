-- =====================================================================
-- UDBHAV 2K27 — Hackathon Task Board and home page buttons
--
-- 1. team_tasks: what each registered team is working on, written by the Lab
--    Lead / Tech Lead of the team's domain. There is no approval step. The team
--    name, Team ID and domain are read from teams and never copied here.
--    (The older tasks table is a different feature: event-wide tasks with an
--    admin approval, a date window and attachments. It is not changed.)
-- 2. homepage_feature.task_board_visible: shows the board and its home page
--    button to the public. Hidden by default.
-- 3. homepage_feature.sample_ppt_visible: shows the Sample PPT button on the
--    home page. Hidden by default and independent of the board.
--
-- The activity history uses the existing audit_log. Nothing is deleted or
-- renamed. Safe to run more than once. Apply after 0010.
--
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================

create table if not exists public.team_tasks (
  id uuid primary key default gen_random_uuid(),
  team_ref uuid not null references public.teams (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 150),
  description text not null default '' check (char_length(description) <= 2000),
  work_assigned text not null default '' check (char_length(work_assigned) <= 2000),
  work_completed text not null default '' check (char_length(work_completed) <= 2000),
  status text not null default 'not_started' check (
    status in ('not_started', 'in_progress', 'completed', 'blocked')
  ),
  priority text not null default 'medium' check (
    priority in ('low', 'medium', 'high', 'urgent')
  ),
  -- Never sent to the public website or copied to the audit log.
  internal_remarks text not null default '' check (char_length(internal_remarks) <= 2000),
  created_by uuid references auth.users (id) on delete set null,
  created_by_email text,
  updated_by uuid references auth.users (id) on delete set null,
  updated_by_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists team_tasks_team_idx on public.team_tasks (team_ref);
create index if not exists team_tasks_updated_idx on public.team_tasks (updated_at desc);

drop trigger if exists team_tasks_set_updated_at on public.team_tasks;
create trigger team_tasks_set_updated_at before update on public.team_tasks
for each row execute function public.set_updated_at();

-- Browsers never write here and, admins aside, never read here. Leads and the
-- public go through Edge Functions, which check the domain and the switch and
-- leave out internal columns.
alter table public.team_tasks enable row level security;
revoke all on public.team_tasks from anon, authenticated;
grant select on public.team_tasks to authenticated;
grant select, insert, update, delete on public.team_tasks to service_role;
drop policy if exists "admins read team_tasks" on public.team_tasks;
create policy "admins read team_tasks" on public.team_tasks
for select to authenticated using (public.is_admin());

alter table public.homepage_feature
add column if not exists task_board_visible boolean not null default false,
add column if not exists sample_ppt_visible boolean not null default false;
