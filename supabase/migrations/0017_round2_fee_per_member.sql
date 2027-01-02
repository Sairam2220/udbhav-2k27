-- =====================================================================
-- UDBHAV 2K27 — Round 2 costs ₹800 per member, not ₹800 per team
--
-- Fees:  Round 1 = ₹50 per member (unchanged), Round 2 = ₹800 per member.
--        4 members ₹3,200, 5 members ₹4,000, 6 members ₹4,800.
--
-- 1. expected_payment_amount(): what an approval and a corrected payment must
--    match, for both rounds.
-- 2. A Round 2 payment can only be saved with exactly that amount.
--
-- No stored row is changed. A Round 2 payment of ₹800 that was saved under the
-- old rule stays; one that is not approved yet can no longer be approved, only
-- rejected or sent back for a correction, which then asks for the new amount.
-- Safe to run more than once. Apply after 0016, then deploy the Edge Functions
-- straight away: the older ones would still save ₹800, which is refused.
--
-- To undo, run the lines between the marks without the "--". Only possible while
-- no Round 2 payment with the new amount exists.
-- [undo]
--   drop trigger if exists payments_round2_amount on public.payments;
--   drop function if exists public.check_round2_amount();
--   alter table public.payments drop constraint if exists payments_round2_amount_check;
--   alter table public.payments add constraint payments_round2_amount_check
--     check (round <> 2 or (amount is not null and amount = 800));
--   create or replace function public.expected_payment_amount(p_team uuid, p_round smallint)
--   returns numeric language sql stable security definer set search_path = public as $$
--     select case
--       when p_round = 2 then 800
--       else 50 * (select count(*) from public.team_members m where m.team_id = p_team)
--     end::numeric;
--   $$;
-- [/undo]
--
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================

create or replace function public.expected_payment_amount(p_team uuid, p_round smallint)
returns numeric language sql stable security definer set search_path = public as $$
  select (case when p_round = 2 then 800 else 50 end
    * (select count(*) from public.team_members m where m.team_id = p_team))::numeric;
$$;

-- A whole number of members' fees, up to the largest team. The exact amount for
-- the team is checked below; this part also fits payments saved before.
alter table public.payments drop constraint if exists payments_round2_amount_check;
alter table public.payments
add constraint payments_round2_amount_check check (
    round <> 2
    or (
      amount is not null
      and amount between 800 and 4800
      and amount % 800 = 0
    )
  );

create or replace function public.check_round2_amount()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.amount is distinct from public.expected_payment_amount(new.team_id, new.round) then
    raise exception 'ROUND2_AMOUNT_WRONG';
  end if;
  return new;
end;
$$;
revoke all on function public.check_round2_amount() from public, anon, authenticated;

drop trigger if exists payments_round2_amount on public.payments;
create trigger payments_round2_amount
before insert or update of amount, team_id, round on public.payments
for each row when (new.round = 2)
execute function public.check_round2_amount();
