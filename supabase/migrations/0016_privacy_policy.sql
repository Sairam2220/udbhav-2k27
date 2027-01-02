-- =====================================================================
-- UDBHAV 2K27 — Privacy Policy text, edited in the Admin Panel
--
-- privacy_policy_versions: every published text, newest last. The website shows
-- the latest one, or its built-in text while this table is empty. A published
-- version is never changed or deleted by the website, so it stays clear which
-- text was online when.
--
-- Nobody can read or write the table with a browser key. Visitors read the text
-- through public-content, and only admins publish through admin-api.
--
-- No existing table or row is changed. Safe to run more than once. Apply after
-- 0015 and before deploying admin-api and public-content.
-- To undo everything, run the line between the marks without the "--". It
-- deletes the published texts; the website then shows its built-in text again.
-- [undo]
--   drop table if exists public.privacy_policy_versions;
-- [/undo]
--
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================

create table if not exists public.privacy_policy_versions (
  -- The next number. Two admins publishing at once cannot both get it.
  version integer primary key check (version > 0),
  -- [{ "title": text, "body": text }], checked by admin-api.
  sections jsonb not null check (
    jsonb_typeof(sections) = 'array' and jsonb_array_length(sections) between 1 and 40
  ),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  created_by_email text not null
);

alter table public.privacy_policy_versions enable row level security;
revoke all on public.privacy_policy_versions from anon, authenticated, service_role;
grant select, insert on public.privacy_policy_versions to service_role;
