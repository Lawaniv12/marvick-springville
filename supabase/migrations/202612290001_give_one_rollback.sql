-- Rollback for 202612290001_give_one.sql. Run in the SQL Editor ONLY to undo that migration.
--
-- WARNING: this permanently deletes the give-one ledger, partners, codes, pending checkouts, payment
-- reviews and sponsor enquiries. Export anything you need first, for example:
--   select * from public.donated_copies;  select * from public.book_payment_reviews;
-- Orders in book_orders are kept; only the two columns this migration added are removed.
--
-- Before rolling back the database, redeploy the previous Edge Functions and site, because the new
-- code calls the functions dropped here.

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('give-one-purge');
  end if;
exception when others then
  raise notice 'No give-one-purge job to unschedule (%).', sqlerrm;
end;
$$;

drop view if exists public.give_one_partner_summary;
drop view if exists public.give_one_pool;

drop function if exists public.admin_add_sponsored_copies(text, text, integer);
drop function if exists public.admin_issue_codes(uuid, integer, integer);
drop function if exists public.admin_add_partner(text, text, text);
drop function if exists public.give_one_public_stats();
drop function if exists public.give_one_rate_limit(text, text, integer, integer);
drop function if exists public.give_one_purge();
drop function if exists public.give_one_delivery_done(uuid, boolean);
drop function if exists public.give_one_delivery_claim(uuid);
drop function if exists public.give_one_redeem_begin(text, text, text);
drop function if exists public.give_one_release_expired();
drop function if exists public.give_one_refund(text);
drop function if exists public.book_flag_payment(text, text, integer, text, text, timestamptz);
drop function if exists public.book_record_payment(text, text, text, text, integer, text, timestamptz, text, text, integer, boolean);

drop table if exists public.sponsor_enquiries;
drop table if exists public.code_deliveries;
drop table if exists public.patient_codes;
drop table if exists public.give_one_partners;
drop table if exists public.donated_copies;
drop table if exists public.book_payment_reviews;
drop table if exists public.book_checkouts;

alter table public.book_orders
  drop column if exists refunded_at,
  drop column if exists order_kind;

drop schema if exists private cascade;
