-- =====================================================================
-- UDBHAV 2K27 — Restore service_role privileges on public schema
--
-- Root cause: the earlier migrations were applied as the `postgres` role,
-- whose default privileges in `public` grant table/sequence/function
-- privileges only to `postgres` itself. The migrations then granted
-- SELECT to `authenticated` (and `anon` where intended), but never to
-- `service_role`. As a result every Edge Function using the service-role
-- key (admin-api, admin-payment, coordinator-api, submit-registration,
-- get-registration, generate-team-id) received "permission denied" on
-- `public.admin_users` and the other public tables, and requireAdmin()
-- treated the lookup failure as "not an admin" -> 403 "Admin access
-- required." even though the user's row exists.
--
-- Fix: grant the trusted server role (`service_role`) the privileges it
-- is expected to have on the public schema. This does NOT change any
-- table structure, RLS policy, or anon/authenticated access; the
-- service role key never reaches the browser and RLS is still bypassed
-- only by that server-side role.
--
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================
-- Existing tables (all RLS still applies to anon/authenticated; service_role
-- is the trusted server-side role used only inside Edge Functions).
grant select,
  insert,
  update,
  delete on all tables in schema public to service_role;
-- Sequences used by next_team_id()/next_task_code() and table defaults.
grant usage,
  select on all sequences in schema public to service_role;
-- RPC functions called by Edge Functions with the service role:
--   next_task_code(), next_team_id(), register_team(...)
grant execute on all functions in schema public to service_role;
-- Keep future migrations applied as `postgres` from reintroducing the gap.
alter default privileges for role postgres in schema public
grant select,
  insert,
  update,
  delete on tables to service_role;
alter default privileges for role postgres in schema public
grant usage,
  select on sequences to service_role;
alter default privileges for role postgres in schema public
grant execute on functions to service_role;