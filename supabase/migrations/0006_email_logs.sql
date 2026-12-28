-- =====================================================================
-- UDBHAV 2K27 — Automated Email Notifications (log + status tracking)
--
-- One row per notification intent. Rows are created ONLY by Edge Functions
-- (service role) and act as both the delivery log shown in the Admin Panel
-- and the idempotency guard: the unique (team_id, email_type, dedupe_key)
-- constraint prevents the same notification from being queued twice.
--
-- status: pending -> sending -> sent | failed
--   * "pending"   — queued, not attempted yet
--   * "sending"   — an attempt is in flight
--   * "sent"      — SMTP provider confirmed acceptance (the ONLY success state)
--   * "failed"    — an attempt failed; last_error holds the reason and the
--                   row can be retried from the Admin Panel
--
-- Reuses public.email_events (n8n idempotency) untouched.
--
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================
create table if not exists public.email_logs (
  id uuid primary key default gen_random_uuid(),
  -- Notification type. registration_confirmation / payment_approved /
  -- payment_rejected are the automated ones; "test" is an admin test send.
  email_type text not null check (
    email_type in (
      'registration_confirmation',
      'payment_approved',
      'payment_rejected',
      'test'
    )
  ),
  -- Team reference (null for admin test emails that are not tied to a team).
  team_id uuid references public.teams (id) on delete cascade,
  -- Human-readable Team ID (e.g. UDB27-T-1001) kept for display/search.
  team_code text,
  payment_id uuid references public.payments (id) on delete
  set null,
    -- Recipient (Team Leader for automated notifications).
    recipient_email text not null,
    recipient_name text,
    subject text not null,
    status text not null default 'pending' check (
      status in ('pending', 'sending', 'sent', 'failed')
    ),
    -- Extra idempotency component, e.g. the payment id for payment emails so an
    -- admin re-approving a different payment for the same team still records a
    -- separate notification.
    dedupe_key text not null default '',
    attempts integer not null default 0,
    last_error text,
    sent_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    -- Idempotency: one notification of a given type per team (+ dedupe key).
    unique (team_id, email_type, dedupe_key)
);
create index if not exists email_logs_status_idx on public.email_logs (status);
create index if not exists email_logs_type_idx on public.email_logs (email_type);
create index if not exists email_logs_created_idx on public.email_logs (created_at desc);
create index if not exists email_logs_recipient_idx on public.email_logs (lower(recipient_email));
drop trigger if exists email_logs_set_updated_at on public.email_logs;
create trigger email_logs_set_updated_at before
update on public.email_logs for each row execute function public.set_updated_at();
-- ---------------------------------------------------------------------
-- Row Level Security — admins may read; all writes go through the
-- Edge Functions (service role).
-- ---------------------------------------------------------------------
alter table public.email_logs enable row level security;
revoke all on public.email_logs
from anon,
  authenticated;
grant select on public.email_logs to authenticated;
drop policy if exists "admins read email_logs" on public.email_logs;
create policy "admins read email_logs" on public.email_logs for
select to authenticated using (public.is_admin());
-- ---------------------------------------------------------------------
-- Privileges for the trusted server role (Edge Functions). Mirrors
-- 0004_service_role_privileges.sql.
-- ---------------------------------------------------------------------
grant select,
  insert,
  update,
  delete on public.email_logs to service_role;