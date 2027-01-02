-- =====================================================================
-- UDBHAV 2K27 — Round 2 payment, opened from the Admin Panel
--
-- homepage_feature gets the switch for Round 2 payments and the UPI account
-- they go to. Closed is the default: the website then shows nothing about paying
-- for Round 2 and submit-round2-payment refuses a payment. It cannot be open
-- without an account.
--
-- Visitors and browser keys cannot read or change this table. Only admins save
-- it, through admin-api; a selected team gets the account through
-- get-registration while Round 2 is open.
--
-- No existing value is changed. Safe to run more than once. Apply after 0018.
-- To undo everything, run the lines between the marks without the "--":
-- [undo]
--   alter table public.homepage_feature
--     drop column if exists round2_payment_open,
--     drop column if exists round2_upi_id,
--     drop column if exists round2_upi_name;
-- [/undo]
--
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================
alter table public.homepage_feature
add column if not exists round2_payment_open boolean not null default false,
add column if not exists round2_upi_id text,
add column if not exists round2_upi_name text;

alter table public.homepage_feature
drop constraint if exists homepage_feature_round2_check;
alter table public.homepage_feature
add constraint homepage_feature_round2_check check (
  (round2_upi_id is null or round2_upi_id ~ '^[A-Za-z0-9._-]{2,100}@[A-Za-z][A-Za-z0-9.-]{1,60}$')
  and (round2_upi_name is null or char_length(btrim(round2_upi_name)) between 1 and 80)
  and (
    not round2_payment_open
    or (round2_upi_id is not null and round2_upi_name is not null)
  )
);
