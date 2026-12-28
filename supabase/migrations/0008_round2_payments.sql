-- =====================================================================
-- UDBHAV 2K27 — Round 2 shortlisting and payments
--
-- Fees:  Round 1 = ₹50 per member, Round 2 = ₹800 per team (fixed).
--
-- 1. payments.round separates the two fees. Every existing payment is a
--    Round 1 payment, which is what the default records.
-- 2. A team may hold one payment per round instead of one payment in total.
--    Transaction IDs stay unique across both rounds.
-- 3. Round 2 payments can only be exactly ₹800.
-- 4. teams.shortlisted_at is set by an admin after the Round 1 evaluation;
--    only shortlisted teams can submit a Round 2 payment.
--
-- Additive: no row is changed or deleted, RLS and grants are untouched.
-- Safe to run more than once. Apply BEFORE deploying the Edge Functions.
--
-- Undo (only while no Round 2 payment exists):
--   alter table public.payments drop constraint payments_team_round_key;
--   alter table public.payments drop constraint payments_round2_amount_check;
--   alter table public.payments add constraint payments_team_id_key unique (team_id);
--   alter table public.payments drop column round;
--   alter table public.teams drop column shortlisted_at;
--
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================
alter table public.payments
add column if not exists round smallint not null default 1;

alter table public.payments drop constraint if exists payments_round_check;
alter table public.payments
add constraint payments_round_check check (round in (1, 2));

alter table public.payments drop constraint if exists payments_round2_amount_check;
alter table public.payments
add constraint payments_round2_amount_check check (
    round <> 2
    or (
      amount is not null
      and amount = 800
    )
  );

alter table public.payments drop constraint if exists payments_team_round_key;
alter table public.payments
add constraint payments_team_round_key unique (team_id, round);
alter table public.payments drop constraint if exists payments_team_id_key;

alter table public.teams
add column if not exists shortlisted_at timestamptz;
