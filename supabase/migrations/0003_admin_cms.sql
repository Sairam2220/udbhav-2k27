-- =====================================================================
-- UDBHAV 2K27 — Admin CMS: Coordinators, Tasks, Sample PPT, Homepage
-- feature slot, audit log and storage buckets.
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================
-- ---------------------------------------------------------------------
-- Helper: updated_at trigger (reuses public.set_updated_at from 0001,
-- re-created defensively in case 0001 was not applied in this project).
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now();
return new;
end;
$$;
-- ---------------------------------------------------------------------
-- Coordinator accounts
-- A coordinator is a Supabase Auth user (auth.users) listed here. Coordinators
-- may ONLY submit/manage their own PENDING tasks. Admins manage this table via
-- the coordinator-admin Edge Function (service role). No public sign-up.
-- ---------------------------------------------------------------------
create table if not exists public.coordinators (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete
  set null,
    email text not null unique check (char_length(trim(email)) > 3),
    full_name text not null check (
      char_length(trim(full_name)) between 2 and 120
    ),
    phone text,
    is_active boolean not null default true,
    created_by uuid references auth.users (id) on delete
  set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    deactivated_at timestamptz,
    last_login_at timestamptz
);
create index if not exists coordinators_active_idx on public.coordinators (is_active);
drop trigger if exists coordinators_set_updated_at on public.coordinators;
create trigger coordinators_set_updated_at before
update on public.coordinators for each row execute function public.set_updated_at();
-- ---------------------------------------------------------------------
-- Tasks (submitted by coordinators, or created directly by admins)
-- Only APPROVED tasks within their start/end date are publicly visible.
-- ---------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  task_code text not null unique,
  -- human-readable Task ID, e.g. TASK-1001
  title text not null check (
    char_length(trim(title)) between 2 and 160
  ),
  description text not null default '',
  category text not null default 'General',
  instructions text not null default '',
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  start_date date,
  end_date date,
  attachment_path text,
  attachment_name text,
  attachment_mime text,
  attachment_size bigint,
  status text not null default 'pending' check (
    status in (
      'pending',
      'approved',
      'rejected',
      'published',
      'expired',
      'withdrawn'
    )
  ),
  -- origin: coordinator-submitted or admin-created directly
  source text not null default 'coordinator' check (source in ('coordinator', 'admin')),
  coordinator_id uuid references public.coordinators (id) on delete
  set null,
    submitted_by_email text,
    submitted_at timestamptz not null default now(),
    reviewed_by uuid references auth.users (id) on delete
  set null,
    reviewed_by_email text,
    reviewed_at timestamptz,
    rejection_reason text,
    created_by uuid references auth.users (id) on delete
  set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    check (
      end_date is null
      or start_date is null
      or end_date >= start_date
    )
);
create index if not exists tasks_status_idx on public.tasks (status);
create index if not exists tasks_coordinator_idx on public.tasks (coordinator_id);
create index if not exists tasks_dates_idx on public.tasks (start_date, end_date);
drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at before
update on public.tasks for each row execute function public.set_updated_at();
-- Task ID sequence (Task IDs are allocated server-side via next_task_code()).
create sequence if not exists public.task_code_seq start 1001;
create or replace function public.next_task_code() returns text language sql security definer
set search_path = public as $$
select 'TASK-' || lpad(nextval('public.task_code_seq')::text, 4, '0');
$$;
revoke all on function public.next_task_code()
from public,
  anon,
  authenticated;
-- ---------------------------------------------------------------------
-- Task approval history (audit trail of the lifecycle)
-- ---------------------------------------------------------------------
create table if not exists public.task_history (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  event text not null check (
    event in (
      'submitted',
      'resubmitted',
      'edited',
      'approved',
      'rejected',
      'published',
      'unpublished',
      'deactivated',
      'withdrawn',
      'deleted'
    )
  ),
  actor_user_id uuid references auth.users (id) on delete
  set null,
    actor_email text,
    note text,
    created_at timestamptz not null default now()
);
create index if not exists task_history_task_idx on public.task_history (task_id, created_at desc);
-- ---------------------------------------------------------------------
-- Sample PPT (one active/primary record; admins can upload/replace/delete)
-- status: draft | approved | published | expired | deactivated
-- Public visibility: status='published' AND now() within start/end window.
-- ---------------------------------------------------------------------
create table if not exists public.sample_ppt (
  id uuid primary key default gen_random_uuid(),
  title text not null check (
    char_length(trim(title)) between 2 and 120
  ),
  description text not null default '',
  file_path text not null unique,
  file_name text not null,
  file_mime text not null,
  file_size bigint not null check (file_size > 0),
  status text not null default 'draft' check (
    status in (
      'draft',
      'approved',
      'published',
      'expired',
      'deactivated'
    )
  ),
  publish_start timestamptz,
  publish_end timestamptz,
  uploaded_by uuid references auth.users (id) on delete
  set null,
    approved_by uuid references auth.users (id) on delete
  set null,
    approved_at timestamptz,
    published_at timestamptz,
    deactivated_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    check (
      publish_end is null
      or publish_start is null
      or publish_end > publish_start
    )
);
create index if not exists sample_ppt_status_idx on public.sample_ppt (status);
drop trigger if exists sample_ppt_set_updated_at on public.sample_ppt;
create trigger sample_ppt_set_updated_at before
update on public.sample_ppt for each row execute function public.set_updated_at();
-- ---------------------------------------------------------------------
-- Homepage feature slot configuration (single row, id = 1)
-- selected_feature: 'sample_ppt' | 'tasks' | 'none'
-- fallback_to_other: when the selected feature is unavailable, check the other
--   feature before hiding the slot.
-- ---------------------------------------------------------------------
create table if not exists public.homepage_feature (
  id smallint primary key default 1 check (id = 1),
  selected_feature text not null default 'none' check (
    selected_feature in ('sample_ppt', 'tasks', 'none')
  ),
  fallback_to_other boolean not null default true,
  updated_by uuid references auth.users (id) on delete
  set null,
    updated_at timestamptz not null default now()
);
insert into public.homepage_feature (id, selected_feature, fallback_to_other)
values (1, 'none', true) on conflict (id) do nothing;
drop trigger if exists homepage_feature_set_updated_at on public.homepage_feature;
create trigger homepage_feature_set_updated_at before
update on public.homepage_feature for each row execute function public.set_updated_at();
-- ---------------------------------------------------------------------
-- Audit log for important admin/coordinator actions
-- ---------------------------------------------------------------------
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users (id) on delete
  set null,
    actor_email text,
    actor_role text not null default 'admin' check (actor_role in ('admin', 'coordinator', 'system')),
    action text not null,
    entity text not null,
    entity_id text,
    details jsonb,
    created_at timestamptz not null default now()
);
create index if not exists audit_log_created_idx on public.audit_log (created_at desc);
-- ---------------------------------------------------------------------
-- Helper: coordinator lookup
-- ---------------------------------------------------------------------
create or replace function public.is_coordinator() returns boolean language sql stable security definer
set search_path = public as $$
select exists (
    select 1
    from public.coordinators c
    where c.user_id = auth.uid()
      and c.is_active = true
  );
$$;
revoke all on function public.is_coordinator()
from public;
grant execute on function public.is_coordinator() to authenticated;
create or replace function public.coordinator_id_for_user(p_user uuid) returns uuid language sql stable security definer
set search_path = public as $$
select c.id
from public.coordinators c
where c.user_id = p_user
  and c.is_active = true;
$$;
revoke all on function public.coordinator_id_for_user(uuid)
from public,
  anon;
grant execute on function public.coordinator_id_for_user(uuid) to authenticated;
-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.coordinators enable row level security;
alter table public.tasks enable row level security;
alter table public.task_history enable row level security;
alter table public.sample_ppt enable row level security;
alter table public.homepage_feature enable row level security;
alter table public.audit_log enable row level security;
-- coordinators: admins read all; a coordinator reads only their own row.
revoke all on public.coordinators
from anon,
  authenticated;
grant select on public.coordinators to authenticated;
drop policy if exists "admins read coordinators" on public.coordinators;
create policy "admins read coordinators" on public.coordinators for
select to authenticated using (public.is_admin());
drop policy if exists "coordinator reads own row" on public.coordinators;
create policy "coordinator reads own row" on public.coordinators for
select to authenticated using (user_id = auth.uid());
-- tasks: admins read all; coordinators read only their own tasks;
-- PUBLIC (anon) can read only approved/published tasks inside their date window.
revoke all on public.tasks
from anon,
  authenticated;
grant select on public.tasks to anon,
  authenticated;
drop policy if exists "admins read tasks" on public.tasks;
create policy "admins read tasks" on public.tasks for
select to authenticated using (public.is_admin());
drop policy if exists "coordinators read own tasks" on public.tasks;
create policy "coordinators read own tasks" on public.tasks for
select to authenticated using (
    public.is_coordinator()
    and coordinator_id = public.coordinator_id_for_user(auth.uid())
  );
drop policy if exists "public read published tasks" on public.tasks;
create policy "public read published tasks" on public.tasks for
select to anon,
  authenticated using (
    status in ('approved', 'published')
    and (
      start_date is null
      or start_date <= current_date
    )
    and (
      end_date is null
      or end_date >= current_date
    )
  );
-- task_history: admins read all. Coordinators see their own task's history
-- (submitted/edited/withdrawn only — approval details are not exposed publicly).
revoke all on public.task_history
from anon,
  authenticated;
grant select on public.task_history to authenticated;
drop policy if exists "admins read task_history" on public.task_history;
create policy "admins read task_history" on public.task_history for
select to authenticated using (public.is_admin());
-- sample_ppt: admins read all; public reads only published + in date range.
revoke all on public.sample_ppt
from anon,
  authenticated;
grant select on public.sample_ppt to anon,
  authenticated;
drop policy if exists "admins read sample_ppt" on public.sample_ppt;
create policy "admins read sample_ppt" on public.sample_ppt for
select to authenticated using (public.is_admin());
drop policy if exists "public read published sample_ppt" on public.sample_ppt;
create policy "public read published sample_ppt" on public.sample_ppt for
select to anon,
  authenticated using (
    status = 'published'
    and (
      publish_start is null
      or publish_start <= now()
    )
    and (
      publish_end is null
      or publish_end >= now()
    )
  );
-- homepage_feature: everyone can read the single config row (public page needs
-- it). Only admins via the Edge Function (service role) can change it.
revoke all on public.homepage_feature
from anon,
  authenticated;
grant select on public.homepage_feature to anon,
  authenticated;
drop policy if exists "public read homepage_feature" on public.homepage_feature;
create policy "public read homepage_feature" on public.homepage_feature for
select to anon,
  authenticated using (true);
drop policy if exists "admins read homepage_feature" on public.homepage_feature;
create policy "admins read homepage_feature" on public.homepage_feature for
select to authenticated using (public.is_admin());
-- audit_log: admins read all; writes only via service role.
revoke all on public.audit_log
from anon,
  authenticated;
grant select on public.audit_log to authenticated;
drop policy if exists "admins read audit_log" on public.audit_log;
create policy "admins read audit_log" on public.audit_log for
select to authenticated using (public.is_admin());
-- ---------------------------------------------------------------------
-- Private storage buckets for protected uploads
--   sample-ppt           → PPT template files (admins upload; public downloads
--                          are served via short-lived signed URLs from the Edge
--                          Function when the record is publicly active).
--   task-attachments     → coordinator task reference files (admins read;
--                          coordinators upload their own via Edge Function).
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('sample-ppt', 'sample-ppt', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public)
values ('task-attachments', 'task-attachments', false) on conflict (id) do nothing;
-- No storage.objects policies for anon/authenticated: all reads and writes go
-- through the Edge Functions (service role). This keeps both buckets private.