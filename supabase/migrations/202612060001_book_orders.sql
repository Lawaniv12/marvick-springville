-- Beyond The Diagnosis: paid ebook delivery
-- Run this in your Supabase Dashboard -> SQL Editor (after 202612050001_newsletter_studio.sql).

-- 1. Private storage bucket for the book file.
--    Upload the PDF to this bucket as "beyond-the-diagnosis.pdf" (Storage -> books -> Upload).
--    The bucket is private: the file can only be reached through short-lived signed links
--    created by the deliver-book Edge Function after a verified payment.
insert into storage.buckets (id, name, public)
values ('books', 'books', false)
on conflict (id) do update set public = false;

-- 2. Orders, one row per verified Paystack payment.
create table if not exists public.book_orders (
  reference text primary key,
  email text not null,
  name text not null default '',
  phone text not null default '',
  amount_kobo integer not null,
  currency text not null default 'NGN',
  paid_at timestamptz,
  emailed_at timestamptz,
  download_count integer not null default 0,
  last_download_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_book_orders_email on public.book_orders (lower(email));
create index if not exists idx_book_orders_created on public.book_orders (created_at desc);

-- Only the Edge Function (service role) writes orders. Newsletter admins can read them.
alter table public.book_orders enable row level security;
revoke all on public.book_orders from anon, authenticated;
grant select on public.book_orders to authenticated;
grant all on public.book_orders to service_role;

drop policy if exists "Admins can read book orders" on public.book_orders;
create policy "Admins can read book orders"
  on public.book_orders
  for select
  to authenticated
  using (public.is_newsletter_admin());
