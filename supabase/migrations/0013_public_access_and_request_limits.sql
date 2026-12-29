-- =====================================================================
-- UDBHAV 2K27 — public access, request limits, Round 2 eligibility
--
-- 1. tasks, sample_ppt and homepage_feature could be read directly with the
--    public key, including staff emails, storage paths and user ids. The
--    website reads them only through the public-content function, which
--    returns safe columns. Admins keep their access and Lab Leads / Tech Leads
--    still read their own tasks.
-- 2. take_request(): counts requests for the public functions. Network
--    addresses are stored only as a keyed hash.
-- 3. Round 2: a payment can be sent or approved only when the Round 1 payment
--    is verified, the evaluation is complete and an admin selected the team.
-- 4. One transaction reference cannot be used twice by adding punctuation.
--
-- No existing row is changed. Safe to run more than once. Apply after 0012.
-- To undo everything, run the lines between the marks without the "--":
-- [undo]
--   drop trigger if exists payments_round2_eligible on public.payments;
--   drop trigger if exists payments_round2_eligible_update on public.payments;
--   drop function if exists public.check_round2_eligible();
--   drop function if exists public.round2_eligible(uuid);
--   drop index if exists public.payments_transaction_id_plain_key;
--   drop function if exists public.take_request(text, integer, integer, boolean);
--   drop table if exists public.request_limits;
--   grant select on public.tasks, public.sample_ppt, public.homepage_feature to anon;
--   create policy "public read published tasks" on public.tasks for select
--     to anon, authenticated using (
--       status in ('approved', 'published')
--       and (start_date is null or start_date <= (now() at time zone 'Asia/Kolkata')::date)
--       and (end_date is null or end_date >= (now() at time zone 'Asia/Kolkata')::date)
--     );
--   create policy "public read published sample_ppt" on public.sample_ppt for select
--     to anon, authenticated using (
--       status = 'published'
--       and (publish_start is null or publish_start <= now())
--       and (publish_end is null or publish_end >= now())
--     );
--   create policy "public read homepage_feature" on public.homepage_feature for select
--     to anon, authenticated using (true);
-- [/undo]
--
-- Run with:  supabase db push   (or paste into the Supabase SQL editor)
-- =====================================================================

-- 1. Direct public reads ------------------------------------------------
revoke all on public.tasks, public.sample_ppt, public.homepage_feature from anon;
drop policy if exists "public read published tasks" on public.tasks;
drop policy if exists "public read published sample_ppt" on public.sample_ppt;
drop policy if exists "public read homepage_feature" on public.homepage_feature;

-- 2. Request limits -----------------------------------------------------
create table if not exists public.request_limits (
  key text primary key check (char_length(key) <= 100),
  window_start timestamptz not null default now(),
  hits integer not null default 0
);
create index if not exists request_limits_window_idx
  on public.request_limits (window_start);
alter table public.request_limits enable row level security;
revoke all on public.request_limits from anon, authenticated;
grant select, insert, update, delete on public.request_limits to service_role;

-- True while the key is within its limit. p_count = false only asks.
create or replace function public.take_request(
  p_key text, p_limit integer, p_window_seconds integer, p_count boolean default true
) returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_start timestamptz := now() - make_interval(secs => p_window_seconds);
  v_hits integer;
begin
  if not p_count then
    select hits into v_hits from public.request_limits
    where key = p_key and window_start > v_start;
    return coalesce(v_hits, 0) < p_limit;
  end if;

  insert into public.request_limits as r (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update set
    hits = case when r.window_start > v_start then r.hits + 1 else 1 end,
    window_start = case when r.window_start > v_start then r.window_start else now() end
  returning hits into v_hits;

  -- Now and then, forget addresses that have been quiet for a day.
  if random() < 0.01 then
    delete from public.request_limits
    where key in (
      select key from public.request_limits
      where window_start < now() - interval '1 day'
      for update skip locked
    );
  end if;
  return v_hits <= p_limit;
end;
$$;
revoke all on function public.take_request(text, integer, integer, boolean)
  from public, anon, authenticated;
grant execute on function public.take_request(text, integer, integer, boolean)
  to service_role;

-- 3. Round 2 eligibility --------------------------------------------------
create or replace function public.round2_eligible(p_team uuid)
returns boolean language sql volatile security definer set search_path = public as $$
  select exists (
    select 1
    from public.teams t
    join public.payments p
      on p.team_id = t.id and p.round = 1 and p.payment_status = 'approved'
    join public.ppt_submissions s
      on s.team_id = t.id and s.evaluation_status = 'completed'
    where t.id = p_team
      and t.registration_status = 'confirmed'
      and t.shortlisted_at is not null
  );
$$;
revoke all on function public.round2_eligible(uuid) from public, anon, authenticated;
grant execute on function public.round2_eligible(uuid) to service_role;

create or replace function public.check_round2_eligible()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Wait for a decision on this team that is being saved right now, in the same
  -- order as decide_payment(): payment, team, then evaluation.
  perform 1 from public.payments
    where team_id = new.team_id and round = 1 for share;
  perform 1 from public.teams where id = new.team_id for share;
  perform 1 from public.ppt_submissions where team_id = new.team_id for share;
  if not public.round2_eligible(new.team_id) then
    raise exception 'TEAM_NOT_SHORTLISTED';
  end if;
  return new;
end;
$$;
revoke all on function public.check_round2_eligible() from public, anon, authenticated;

-- A new payment, new payment details, or an approval. Rejecting, asking for a
-- correction and reopening stay possible, and stored payments are not touched.
drop trigger if exists payments_round2_eligible on public.payments;
drop trigger if exists payments_round2_eligible_update on public.payments;
create trigger payments_round2_eligible
before insert on public.payments
for each row when (new.round = 2)
execute function public.check_round2_eligible();
create trigger payments_round2_eligible_update
before update on public.payments
for each row when (
  new.round = 2 and (
    new.transaction_id is distinct from old.transaction_id
    or (new.payment_status = 'approved' and old.payment_status <> 'approved')
  )
)
execute function public.check_round2_eligible();

-- 4. One reference, one payment -------------------------------------------
-- The functions already store references without punctuation. This also
-- compares them with rows saved before that. As in 0009, it is skipped when
-- old rows already clash, and nothing is changed.
do $$ begin
  if exists (
    select 1 from public.payments
    group by upper(regexp_replace(transaction_id, '[^[:alnum:]]', '', 'g'))
    having count(*) > 1
  ) then
    raise notice 'payments_transaction_id_plain_key skipped: duplicate transaction IDs exist';
  else
    create unique index if not exists payments_transaction_id_plain_key
      on public.payments (upper(regexp_replace(transaction_id, '[^[:alnum:]]', '', 'g')));
  end if;
end $$;
