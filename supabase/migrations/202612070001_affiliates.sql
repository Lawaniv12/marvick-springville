-- Beyond The Diagnosis: affiliate links + commission tracking
-- Run this in your Supabase Dashboard -> SQL Editor (after 202612060001_book_orders.sql).
--
-- How it works:
--   * Each affiliate gets a Paystack subaccount (their bank account) and a short code, e.g. "ada".
--   * Their link is https://www.marvicspringville.com/?ref=ada
--   * When someone buys through that link, Paystack splits the payment automatically:
--     the affiliate's commission goes to their bank, the rest to yours.

-- 1. Affiliates
create table if not exists public.affiliates (
  code text primary key check (code ~ '^[a-z0-9-]{2,40}$'),
  name text not null,
  email text not null default '',
  phone text not null default '',
  subaccount_code text not null unique check (subaccount_code ~ '^ACCT_'),
  commission_percent numeric(5, 2) not null default 20
    check (commission_percent > 0 and commission_percent < 100),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.affiliates enable row level security;
revoke all on public.affiliates from anon, authenticated;
grant select, insert, update, delete on public.affiliates to authenticated;
grant all on public.affiliates to service_role;

drop policy if exists "Admins manage affiliates" on public.affiliates;
create policy "Admins manage affiliates"
  on public.affiliates
  for all
  to authenticated
  using (public.is_newsletter_admin())
  with check (public.is_newsletter_admin());

-- 2. Public lookup used by the checkout: only active affiliates, only what the checkout needs.
create or replace function public.get_affiliate(p_code text)
returns table (code text, name text, subaccount_code text, commission_percent numeric)
language sql
stable
security definer
set search_path = public
as $$
  select a.code, a.name, a.subaccount_code, a.commission_percent
  from public.affiliates a
  where a.code = lower(trim(p_code)) and a.active;
$$;

revoke all on function public.get_affiliate(text) from public;
grant execute on function public.get_affiliate(text) to anon, authenticated;

-- 3. Which affiliate earned each order
alter table public.book_orders
  add column if not exists affiliate_code text references public.affiliates (code) on update cascade,
  add column if not exists affiliate_commission_kobo integer,
  add column if not exists needs_review boolean not null default false;

create index if not exists idx_book_orders_affiliate on public.book_orders (affiliate_code);

-- 4. Sales summary per affiliate (run: select * from public.affiliate_sales;)
create or replace view public.affiliate_sales
with (security_invoker = true) as
select
  a.code,
  a.name,
  a.commission_percent,
  count(o.reference) as sales,
  coalesce(sum(o.amount_kobo), 0) / 100 as revenue_naira,
  coalesce(sum(o.affiliate_commission_kobo), 0) / 100 as commission_naira
from public.affiliates a
left join public.book_orders o on o.affiliate_code = a.code
group by a.code, a.name, a.commission_percent;

revoke all on public.affiliate_sales from anon;
grant select on public.affiliate_sales to authenticated;
