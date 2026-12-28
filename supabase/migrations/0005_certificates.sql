-- =====================================================================
-- UDBHAV 2K27 — Participant Certificates
--
-- One row per team member (participant). The row holds a stable,
-- human-readable certificate ID (UDB27-CERT-0001 ...) and the status of
-- certificate generation + email delivery. Certificate images are stored
-- in the private `certificates` storage bucket.
--
-- Rows are created/updated ONLY by the certificate-api Edge Function
-- (service role). No anon/authenticated write access.
--
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================
-- Human-readable certificate IDs (certificate_id = 'UDB27-CERT-' || lpad(seq, 4)).
-- Sequence starts at 1001 to match the Team ID / Task Code convention.
create sequence if not exists public.certificate_id_seq start 1001;
create or replace function public.next_certificate_id() returns text language sql security definer
set search_path = public as $$
select 'UDB27-CERT-' || lpad(
    nextval('public.certificate_id_seq')::text,
    4,
    '0'
  );
$$;
revoke all on function public.next_certificate_id()
from public,
  anon,
  authenticated;
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  certificate_id text not null unique default public.next_certificate_id(),
  -- Participant reference. ON DELETE CASCADE so removing a team/member
  -- removes the certificate record too; the certificate is tied to a
  -- real registered participant and is never an orphan.
  member_id uuid not null unique references public.team_members (id) on delete cascade,
  team_id uuid not null references public.teams (id) on delete cascade,
  -- Snapshot of the participant details used on the certificate so the
  -- certificate remains reproducible even if the registration is edited.
  full_name text not null,
  email text not null,
  team_name text not null,
  team_code text not null,
  -- Generation status: pending -> generated (image exists in storage).
  generation_status text not null default 'pending' check (
    generation_status in ('pending', 'generated', 'failed')
  ),
  -- Email delivery status: not_sent -> sending -> sent | failed.
  email_status text not null default 'not_sent' check (
    email_status in ('not_sent', 'sending', 'sent', 'failed')
  ),
  -- Storage object path inside the private `certificates` bucket.
  file_path text,
  file_name text,
  file_size bigint,
  generated_at timestamptz,
  generated_by uuid references auth.users (id) on delete
  set null,
    -- Email tracking.
    sent_at timestamptz,
    sent_to text,
    email_provider_id text,
    last_error text,
    send_attempts integer not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
create index if not exists certificates_member_idx on public.certificates (member_id);
create index if not exists certificates_team_idx on public.certificates (team_id);
create index if not exists certificates_email_status_idx on public.certificates (email_status);
create index if not exists certificates_generation_status_idx on public.certificates (generation_status);
create index if not exists certificates_created_idx on public.certificates (created_at desc);
drop trigger if exists certificates_set_updated_at on public.certificates;
create trigger certificates_set_updated_at before
update on public.certificates for each row execute function public.set_updated_at();
-- ---------------------------------------------------------------------
-- Row Level Security — admins may read; all writes go through the
-- certificate-api Edge Function (service role).
-- ---------------------------------------------------------------------
alter table public.certificates enable row level security;
revoke all on public.certificates
from anon,
  authenticated;
grant select on public.certificates to authenticated;
drop policy if exists "admins read certificates" on public.certificates;
create policy "admins read certificates" on public.certificates for
select to authenticated using (public.is_admin());
-- ---------------------------------------------------------------------
-- Private storage bucket for generated certificate images.
-- Only the service role (Edge Function) can read/write it.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('certificates', 'certificates', false) on conflict (id) do nothing;
-- ---------------------------------------------------------------------
-- Privileges for the trusted server role (Edge Functions). Mirrors
-- 0004_service_role_privileges.sql for the new table/sequence/function.
-- ---------------------------------------------------------------------
grant select,
  insert,
  update,
  delete on public.certificates to service_role;
grant usage,
  select on sequence public.certificate_id_seq to service_role;
grant execute on function public.next_certificate_id() to service_role;