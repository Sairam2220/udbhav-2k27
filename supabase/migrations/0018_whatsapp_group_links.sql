-- =====================================================================
-- UDBHAV 2K27 — WhatsApp group links, edited in the Admin Panel
--
-- homepage_feature gets the two invite links and the time they were last saved.
-- While they were never saved, the website uses the links of its build settings.
--
-- The table already has row level security: no browser key can change it, and
-- visitors cannot read it. They get the two links through public-content; only
-- admins save them, through admin-api. The check below repeats what admin-api
-- accepts, so that nothing but a WhatsApp invite link can ever be stored.
--
-- No existing value is changed. Safe to run more than once. Apply after 0017 and
-- before deploying admin-api and public-content.
-- To undo everything, run the lines between the marks without the "--":
-- [undo]
--   alter table public.homepage_feature
--     drop column if exists whatsapp_captains_url,
--     drop column if exists whatsapp_avengers_url,
--     drop column if exists whatsapp_links_saved_at;
-- [/undo]
--
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================
alter table public.homepage_feature
add column if not exists whatsapp_captains_url text,
add column if not exists whatsapp_avengers_url text,
add column if not exists whatsapp_links_saved_at timestamptz;

alter table public.homepage_feature
drop constraint if exists homepage_feature_whatsapp_urls_check;
alter table public.homepage_feature
add constraint homepage_feature_whatsapp_urls_check check (
  (whatsapp_captains_url is null
    or whatsapp_captains_url ~ '^https://chat\.whatsapp\.com/[A-Za-z0-9]{10,40}$')
  and (whatsapp_avengers_url is null
    or whatsapp_avengers_url ~ '^https://chat\.whatsapp\.com/[A-Za-z0-9]{10,40}$')
);
