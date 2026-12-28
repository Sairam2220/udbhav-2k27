-- =====================================================================
-- UDBHAV 2K27 — First-Year UI/UX Track registration, coordinator domain
-- access, and IST date windows
--
-- 1. teams.domain_id also accepts 'first-year', so the fifth event domain can
--    be registered for. 'hma' stays valid: existing rows may reference it.
-- 2. coordinators.assigned_domains lists the domains whose teams a coordinator
--    may view (read-only, through the coordinator-api Edge Function). The
--    default is empty, so nobody gains access until an admin assigns a domain.
-- 3. Public task windows follow the calendar day in India instead of UTC,
--    where they opened and closed at 5:30 AM IST.
--
-- Additive only: no rows are changed or deleted and RLS stays enabled.
-- Safe to run more than once.
--
-- Undo (only while no team uses 'first-year'):
--   alter table public.teams drop constraint teams_domain_id_check;
--   alter table public.teams add constraint teams_domain_id_check
--     check (domain_id in ('aiml', 'cyber', 'iot', 'web', 'hma'));
--   alter table public.coordinators drop column assigned_domains;
--
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================
alter table public.teams drop constraint if exists teams_domain_id_check;
alter table public.teams
add constraint teams_domain_id_check check (
    domain_id in ('aiml', 'cyber', 'iot', 'web', 'hma', 'first-year')
  );

alter table public.coordinators
add column if not exists assigned_domains text [] not null default '{}';
alter table public.coordinators drop constraint if exists coordinators_assigned_domains_check;
alter table public.coordinators
add constraint coordinators_assigned_domains_check check (
    assigned_domains <@ array ['aiml', 'cyber', 'iot', 'web', 'hma', 'first-year']::text []
  );

drop policy if exists "public read published tasks" on public.tasks;
create policy "public read published tasks" on public.tasks for
select to anon,
  authenticated using (
    status in ('approved', 'published')
    and (
      start_date is null
      or start_date <= (now() at time zone 'Asia/Kolkata')::date
    )
    and (
      end_date is null
      or end_date >= (now() at time zone 'Asia/Kolkata')::date
    )
  );
