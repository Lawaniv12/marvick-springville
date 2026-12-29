-- Beyond The Diagnosis: ₦5,000 price, "buy one, give one", patient codes and sponsor enquiries.
-- Run in Supabase Dashboard -> SQL Editor, after 202612070001_affiliates.sql.
-- Undo with 202612290001_give_one_rollback.sql.
--
-- What this adds
--   book_checkouts        a pending order per checkout, holding the amount the server expects
--   book_payment_reviews  payments that failed the checks, for a person to look at (never silently dropped)
--   donated_copies        the give-one ledger: one row per donated copy (purchase or sponsor)
--   give_one_partners     clinics and support groups that hand codes to patients
--   patient_codes         single-use codes, stored only as a keyed hash
--   code_deliveries       the email a code was redeemed with, kept only until the email is sent (max 7 days)
--   sponsor_enquiries     messages from organisations that want to sponsor copies
--
-- Every change to the ledger goes through the functions below. Each runs as one transaction and locks
-- the rows it changes, so webhook retries, double clicks and simultaneous redemptions cannot count or
-- spend a copy twice.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------------------------------
-- Private settings and helpers (not reachable through the public API)
-- ---------------------------------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public;

create table if not exists private.give_one_settings (
  id boolean primary key default true check (id),
  -- Secret key for hashing codes, emails and rate-limit keys. Generated here, never leaves the database.
  pepper text not null default encode(gen_random_bytes(32), 'hex'),
  code_ttl_days integer not null default 90 check (code_ttl_days between 1 and 365),
  -- The public "copies given" total stays hidden until this many copies have been redeemed.
  public_total_min_redeemed integer not null default 25 check (public_total_min_redeemed >= 0)
);
insert into private.give_one_settings default values on conflict (id) do nothing;

create or replace function private.hmac_hex(p_value text)
returns text
language sql
stable
set search_path = public, extensions, private
as $$
  select encode(hmac(p_value, (select pepper from private.give_one_settings), 'sha256'), 'hex');
$$;

-- 8 characters from an alphabet without look-alikes (no 0/O, 1/I/L). Rejection sampling avoids bias.
create or replace function private.random_code()
returns text
language plpgsql
volatile
set search_path = public, extensions, private
as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; -- 31 characters
  bytes bytea;
  result text := '';
  b integer;
begin
  while length(result) < 8 loop
    bytes := gen_random_bytes(16);
    for i in 0..15 loop
      b := get_byte(bytes, i);
      if b < 248 and length(result) < 8 then -- 248 = 31 * 8
        result := result || substr(alphabet, (b % 31) + 1, 1);
      end if;
    end loop;
  end loop;
  return result;
end;
$$;

create or replace function private.normalize_code(p_code text)
returns text
language sql
immutable
as $$
  select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

create table if not exists private.rate_limits (
  bucket text not null,
  key_hash text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (bucket, key_hash, window_start)
);

-- Counts one attempt and returns true while the caller is within p_max attempts per window.
-- Keys (IP addresses) are stored only as a keyed hash.
create or replace function private.rate_limit_hit(p_bucket text, p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
set search_path = public, extensions, private
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into private.rate_limits (bucket, key_hash, window_start, hits)
  values (p_bucket, private.hmac_hex('rl:' || coalesce(p_key, '')), v_window, 1)
  on conflict (bucket, key_hash, window_start)
    do update set hits = private.rate_limits.hits + 1
  returning hits into v_hits;
  return v_hits <= p_max;
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.book_checkouts (
  reference text primary key check (reference ~ '^BOOK-BTD-[A-Za-z0-9-]{6,80}$'),
  email text not null,
  name text not null default '',
  phone text not null default '',
  expected_amount_kobo integer not null check (expected_amount_kobo > 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  affiliate_code text references public.affiliates (code) on update cascade,
  status text not null default 'pending' check (status in ('pending', 'paid')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists idx_book_checkouts_created on public.book_checkouts (created_at desc);

alter table public.book_orders
  add column if not exists order_kind text not null default 'standard' check (order_kind in ('standard', 'legacy')),
  add column if not exists refunded_at timestamptz;

create table if not exists public.book_payment_reviews (
  reference text primary key,
  reason text not null,
  amount_kobo integer,
  currency text,
  email text,
  paystack_created_at timestamptz,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  seen_count integer not null default 1,
  resolved_at timestamptz,
  note text
);

-- ---------------------------------------------------------------------------------------------------
-- Give-one ledger, partners, codes
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.donated_copies (
  id bigint generated always as identity primary key,
  source text not null check (source in ('purchase', 'sponsor')),
  source_ref text not null check (length(source_ref) between 1 and 200), -- Paystack reference, or the sponsor's payment reference
  seq integer not null default 1 check (seq > 0),                         -- copy number within a sponsor payment
  sponsor_name text,
  status text not null default 'available' check (status in ('available', 'reserved', 'redeemed', 'withdrawn')),
  created_at timestamptz not null default now(),
  reserved_at timestamptz,
  redeemed_at timestamptz,
  withdrawn_at timestamptz,
  unique (source, source_ref, seq)
);
create index if not exists idx_donated_copies_status on public.donated_copies (status, id);

create table if not exists public.give_one_partners (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 200),
  kind text not null default 'clinic' check (kind in ('clinic', 'support_group', 'ngo', 'other')),
  contact text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.patient_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  partner_id uuid not null references public.give_one_partners (id),
  batch_id uuid not null,
  copy_id bigint not null references public.donated_copies (id),
  status text not null default 'issued' check (status in ('issued', 'redeeming', 'redeemed', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  redeemed_at timestamptz,
  expired_at timestamptz
);
-- A copy can back only one live code. Expired codes keep their copy_id for history.
create unique index if not exists uq_patient_codes_live_copy
  on public.patient_codes (copy_id) where status in ('issued', 'redeeming', 'redeemed');
create index if not exists idx_patient_codes_expiry on public.patient_codes (expires_at) where status = 'issued';

-- Kept apart from patient_codes so nothing that lists codes or partners can ever include an email.
create table if not exists public.code_deliveries (
  code_id uuid primary key references public.patient_codes (id) on delete cascade,
  email text,      -- cleared as soon as the email is accepted for sending, or after 7 days at most
  email_hash text, -- lets the same person retry after a failed send; cleared with the email
  attempts integer not null default 0,
  claimed_at timestamptz,
  started_at timestamptz not null default now(),
  sent_at timestamptz,
  purge_after timestamptz not null default now() + interval '7 days'
);

create table if not exists public.sponsor_enquiries (
  id uuid primary key default gen_random_uuid(),
  organisation text not null,
  contact_name text not null,
  email text not null,
  copies integer not null check (copies between 1 and 100000),
  message text not null default '',
  created_at timestamptz not null default now(),
  emailed_at timestamptz
);

-- ---------------------------------------------------------------------------------------------------
-- Access: only the Edge Functions (service role) write. Admins (newsletter_admins) can read what they
-- need in the dashboard. code_deliveries and private.* are never readable through the API.
-- ---------------------------------------------------------------------------------------------------
alter table public.book_checkouts enable row level security;
alter table public.book_payment_reviews enable row level security;
alter table public.donated_copies enable row level security;
alter table public.give_one_partners enable row level security;
alter table public.patient_codes enable row level security;
alter table public.code_deliveries enable row level security;
alter table public.sponsor_enquiries enable row level security;

revoke all on public.book_checkouts, public.book_payment_reviews, public.donated_copies, public.give_one_partners,
  public.patient_codes, public.code_deliveries, public.sponsor_enquiries from anon, authenticated;
grant select on public.book_checkouts, public.book_payment_reviews, public.donated_copies, public.give_one_partners,
  public.patient_codes, public.sponsor_enquiries to authenticated;
grant all on public.book_checkouts, public.book_payment_reviews, public.donated_copies, public.give_one_partners,
  public.patient_codes, public.code_deliveries, public.sponsor_enquiries to service_role;

drop policy if exists "Admins read checkouts" on public.book_checkouts;
create policy "Admins read checkouts" on public.book_checkouts for select to authenticated using (public.is_newsletter_admin());
drop policy if exists "Admins read payment reviews" on public.book_payment_reviews;
create policy "Admins read payment reviews" on public.book_payment_reviews for select to authenticated using (public.is_newsletter_admin());
drop policy if exists "Admins read donated copies" on public.donated_copies;
create policy "Admins read donated copies" on public.donated_copies for select to authenticated using (public.is_newsletter_admin());
drop policy if exists "Admins read partners" on public.give_one_partners;
create policy "Admins read partners" on public.give_one_partners for select to authenticated using (public.is_newsletter_admin());
drop policy if exists "Admins read code status" on public.patient_codes;
create policy "Admins read code status" on public.patient_codes for select to authenticated using (public.is_newsletter_admin());
drop policy if exists "Admins read sponsor enquiries" on public.sponsor_enquiries;
create policy "Admins read sponsor enquiries" on public.sponsor_enquiries for select to authenticated using (public.is_newsletter_admin());

-- ---------------------------------------------------------------------------------------------------
-- Payments (called by the Edge Functions)
-- ---------------------------------------------------------------------------------------------------

-- Records a verified payment once, and for a standard order adds exactly one donated copy.
-- Safe to call again for the same reference (webhook retries, browser + webhook racing).
create or replace function public.book_record_payment(
  p_reference text,
  p_email text,
  p_name text,
  p_phone text,
  p_amount_kobo integer,
  p_currency text,
  p_paid_at timestamptz,
  p_kind text,
  p_affiliate_code text,
  p_affiliate_commission_kobo integer,
  p_needs_review boolean
)
returns table (is_new boolean, donated boolean)
language plpgsql
security definer
set search_path = public, extensions, private
as $$
declare
  v_new boolean;
  v_donated boolean := false;
begin
  if p_kind not in ('standard', 'legacy') then
    raise exception 'Unknown order kind %', p_kind;
  end if;

  insert into public.book_orders (
    reference, email, name, phone, amount_kobo, currency, paid_at,
    affiliate_code, affiliate_commission_kobo, needs_review, order_kind
  ) values (
    p_reference, p_email, coalesce(p_name, ''), coalesce(p_phone, ''), p_amount_kobo, p_currency, p_paid_at,
    p_affiliate_code, p_affiliate_commission_kobo, coalesce(p_needs_review, false), p_kind
  )
  on conflict (reference) do nothing;
  v_new := found;

  -- Legacy (old-price) orders never add a donated copy.
  if v_new and p_kind = 'standard' then
    insert into public.donated_copies (source, source_ref) values ('purchase', p_reference)
    on conflict (source, source_ref, seq) do nothing;
    v_donated := found;
  end if;

  update public.book_checkouts
     set status = 'paid', paid_at = coalesce(paid_at, p_paid_at)
   where reference = p_reference and status = 'pending';

  return query select v_new, v_donated;
end;
$$;

-- A payment that failed the checks. Kept for a person to resolve, so a real buyer is never ignored.
create or replace function public.book_flag_payment(
  p_reference text,
  p_reason text,
  p_amount_kobo integer,
  p_currency text,
  p_email text,
  p_paystack_created_at timestamptz
)
returns void
language sql
security definer
set search_path = public, extensions, private
as $$
  insert into public.book_payment_reviews (reference, reason, amount_kobo, currency, email, paystack_created_at)
  values (p_reference, p_reason, p_amount_kobo, p_currency, p_email, p_paystack_created_at)
  on conflict (reference) do update
    set reason = excluded.reason,
        last_seen_at = now(),
        seen_count = public.book_payment_reviews.seen_count + 1;
$$;

-- Refund: withdraw the donated copy if it is still in the pool. A copy already reserved by a code
-- (or redeemed) stays with the patient; the result says so, for the admin to see.
-- Returns: withdrawn | already_withdrawn | kept_reserved | kept_redeemed | no_copy | unknown_order
create or replace function public.give_one_refund(p_reference text)
returns text
language plpgsql
security definer
set search_path = public, extensions, private
as $$
declare
  v_status text;
begin
  update public.book_orders set refunded_at = coalesce(refunded_at, now()) where reference = p_reference;
  if not found then
    return 'unknown_order';
  end if;

  update public.donated_copies
     set status = 'withdrawn', withdrawn_at = now()
   where source = 'purchase' and source_ref = p_reference and status = 'available';
  if found then
    return 'withdrawn';
  end if;

  select status into v_status from public.donated_copies where source = 'purchase' and source_ref = p_reference;
  return case v_status
    when 'withdrawn' then 'already_withdrawn'
    when 'reserved' then 'kept_reserved'
    when 'redeemed' then 'kept_redeemed'
    else 'no_copy'
  end;
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- Codes
-- ---------------------------------------------------------------------------------------------------

-- Expired, unused codes give their copy back to the pool (or withdraw it if its purchase was refunded).
create or replace function public.give_one_release_expired()
returns integer
language plpgsql
security definer
set search_path = public, extensions, private
as $$
declare
  v_count integer;
begin
  with expired as (
    update public.patient_codes
       set status = 'expired', expired_at = now()
     where status = 'issued' and expires_at <= now()
    returning copy_id
  )
  , outcome as (
    select e.copy_id,
           exists (
             select 1
               from public.donated_copies c
               join public.book_orders o on o.reference = c.source_ref
              where c.id = e.copy_id and c.source = 'purchase' and o.refunded_at is not null
           ) as refunded
      from expired e
  )
  update public.donated_copies d
     set status = case when outcome.refunded then 'withdrawn' else 'available' end,
         reserved_at = null,
         withdrawn_at = case when outcome.refunded then now() else d.withdrawn_at end
    from outcome
   where d.id = outcome.copy_id
     and d.status = 'reserved';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Starts a redemption. Atomic: of two simultaneous requests for one code, exactly one gets 'ok'.
-- Returns result = ok | retry | rejected | rate_limited. 'retry' means the same code and the same email
-- after a send that did not go through: it reuses the same copy.
create or replace function public.give_one_redeem_begin(p_code text, p_email text, p_client_key text)
returns table (result text, code_id uuid)
language plpgsql
security definer
set search_path = public, extensions, private
as $$
#variable_conflict use_column
declare
  v_code text := private.normalize_code(p_code);
  v_email text := lower(trim(coalesce(p_email, '')));
  v_hash text;
  v_email_hash text;
  v_id uuid;
  v_copy bigint;
begin
  if not private.rate_limit_hit('redeem', coalesce(p_client_key, ''), 10, 900)
     or not private.rate_limit_hit('redeem-all', '*', 600, 3600) then
    return query select 'rate_limited'::text, null::uuid;
    return;
  end if;

  if length(v_code) <> 8 or length(v_email) > 254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    return query select 'rejected'::text, null::uuid;
    return;
  end if;

  v_hash := private.hmac_hex('code:' || v_code);
  v_email_hash := private.hmac_hex('email:' || v_email);

  update public.patient_codes
     set status = 'redeeming', redeemed_at = now()
   where code_hash = v_hash and status = 'issued' and expires_at > now()
  returning id, copy_id into v_id, v_copy;

  if found then
    update public.donated_copies set status = 'redeemed', redeemed_at = now() where id = v_copy;
    insert into public.code_deliveries (code_id, email, email_hash) values (v_id, v_email, v_email_hash);
    return query select 'ok'::text, v_id;
    return;
  end if;

  select c.id into v_id
    from public.patient_codes c
    join public.code_deliveries d on d.code_id = c.id
   where c.code_hash = v_hash
     and c.status = 'redeeming'
     and d.sent_at is null
     and d.email is not null
     and d.email_hash = v_email_hash;
  if found then
    return query select 'retry'::text, v_id;
    return;
  end if;

  return query select 'rejected'::text, null::uuid;
end;
$$;

-- Claims the right to send the email for a redemption, so two requests never both send it.
-- Returns the email to send to, or null if another request is sending it (or it was already sent).
create or replace function public.give_one_delivery_claim(p_code_id uuid)
returns text
language plpgsql
security definer
set search_path = public, extensions, private
as $$
declare
  v_email text;
begin
  update public.code_deliveries
     set claimed_at = now(), attempts = attempts + 1
   where code_id = p_code_id
     and sent_at is null
     and email is not null
     and (claimed_at is null or claimed_at < now() - interval '2 minutes')
  returning email into v_email;
  return v_email;
end;
$$;

-- Marks the send as done (deletes the email address) or releases the claim so it can be retried.
create or replace function public.give_one_delivery_done(p_code_id uuid, p_sent boolean)
returns void
language plpgsql
security definer
set search_path = public, extensions, private
as $$
begin
  if p_sent then
    update public.code_deliveries
       set sent_at = now(), email = null, email_hash = null, claimed_at = null
     where code_id = p_code_id;
    update public.patient_codes set status = 'redeemed' where id = p_code_id and status = 'redeeming';
  else
    update public.code_deliveries set claimed_at = null where code_id = p_code_id and sent_at is null;
  end if;
end;
$$;

-- Housekeeping (scheduled hourly below): delete emails older than 7 days, old rate-limit rows, and release expired codes.
create or replace function public.give_one_purge()
returns void
language plpgsql
security definer
set search_path = public, extensions, private
as $$
begin
  update public.code_deliveries
     set email = null, email_hash = null
   where purge_after <= now() and (email is not null or email_hash is not null);
  delete from private.rate_limits where window_start < now() - interval '1 day';
  perform public.give_one_release_expired();
end;
$$;

-- Shared rate limit for the other public Edge Functions (checkout, sponsor form).
create or replace function public.give_one_rate_limit(p_bucket text, p_key text, p_max integer, p_window_seconds integer)
returns boolean
language sql
security definer
set search_path = public, extensions, private
as $$
  select private.rate_limit_hit(p_bucket, p_key, p_max, p_window_seconds);
$$;

-- Public total, from the ledger. Both numbers stay null until enough copies have been redeemed.
create or replace function public.give_one_public_stats()
returns table (copies_funded bigint, copies_redeemed bigint)
language sql
stable
security definer
set search_path = public, extensions, private
as $$
  with totals as (
    select count(*) filter (where status <> 'withdrawn') as funded,
           count(*) filter (where status = 'redeemed') as redeemed
      from public.donated_copies
  )
  select case when t.redeemed >= s.public_total_min_redeemed then t.funded end,
         case when t.redeemed >= s.public_total_min_redeemed then t.redeemed end
    from totals t, private.give_one_settings s;
$$;

-- ---------------------------------------------------------------------------------------------------
-- Admin (run in the SQL Editor, which requires your Supabase login; not callable through the API)
-- ---------------------------------------------------------------------------------------------------

-- select public.admin_add_partner('Hope Clinic, Yaba', 'clinic', 'Nurse in charge, 0800...');
create or replace function public.admin_add_partner(p_name text, p_kind text default 'clinic', p_contact text default '')
returns uuid
language plpgsql
security definer
set search_path = public, extensions, private
as $$
declare
  v_id uuid;
begin
  insert into public.give_one_partners (name, kind, contact)
  values (trim(p_name), p_kind, coalesce(trim(p_contact), ''))
  returning id into v_id;
  return v_id;
end;
$$;

-- select * from public.admin_issue_codes('<partner id>', 20);
-- Returns the codes ONCE (only their hashes are stored): use "Export -> CSV" on the result straight away.
-- Each code reserves one donated copy. If there are not enough copies, no codes are issued at all.
create or replace function public.admin_issue_codes(p_partner_id uuid, p_count integer, p_ttl_days integer default null)
returns table (code text, partner text, expires_at timestamptz, batch uuid)
language plpgsql
security definer
set search_path = public, extensions, private
as $$
#variable_conflict use_column
declare
  v_partner text;
  v_ttl integer;
  v_expires timestamptz;
  v_batch uuid := gen_random_uuid();
  v_ids bigint[];
  v_copy bigint;
  v_code text;
  v_constraint text;
begin
  if p_count is null or p_count < 1 or p_count > 500 then
    raise exception 'Issue between 1 and 500 codes at a time.';
  end if;
  select name into v_partner from public.give_one_partners where id = p_partner_id and active;
  if v_partner is null then
    raise exception 'Unknown or inactive partner.';
  end if;

  perform public.give_one_release_expired();

  select coalesce(p_ttl_days, s.code_ttl_days) into v_ttl from private.give_one_settings s;
  if v_ttl < 1 or v_ttl > 365 then
    raise exception 'Codes must expire within 1 to 365 days.';
  end if;
  v_expires := now() + make_interval(days => v_ttl);

  select array_agg(id order by id) into v_ids
    from (
      select id from public.donated_copies
       where status = 'available'
       order by id
       limit p_count
       for update skip locked
    ) available;

  if coalesce(array_length(v_ids, 1), 0) < p_count then
    raise exception 'Only % donated copies are available, so no codes were issued.', coalesce(array_length(v_ids, 1), 0);
  end if;

  foreach v_copy in array v_ids loop
    loop
      v_code := private.random_code();
      begin
        insert into public.patient_codes (code_hash, partner_id, batch_id, copy_id, expires_at)
        values (private.hmac_hex('code:' || v_code), p_partner_id, v_batch, v_copy, v_expires);
        exit;
      exception when unique_violation then
        get stacked diagnostics v_constraint = constraint_name;
        if v_constraint <> 'patient_codes_code_hash_key' then
          raise;
        end if; -- a hash collision: try another code
      end;
    end loop;

    update public.donated_copies set status = 'reserved', reserved_at = now() where id = v_copy;

    code := substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4);
    partner := v_partner;
    expires_at := v_expires;
    batch := v_batch;
    return next;
  end loop;
end;
$$;

-- select public.admin_add_sponsored_copies('Acme Foundation', 'TRF-2026-0042', 50);
-- Run once the sponsor's payment is confirmed. Re-running with the same reference adds nothing.
create or replace function public.admin_add_sponsored_copies(p_sponsor text, p_payment_reference text, p_copies integer)
returns integer
language plpgsql
security definer
set search_path = public, extensions, private
as $$
declare
  v_added integer;
begin
  if p_copies is null or p_copies < 1 or p_copies > 100000 then
    raise exception 'Copies must be between 1 and 100000.';
  end if;
  if coalesce(trim(p_payment_reference), '') = '' or coalesce(trim(p_sponsor), '') = '' then
    raise exception 'Sponsor name and payment reference are required.';
  end if;
  insert into public.donated_copies (source, source_ref, seq, sponsor_name)
  select 'sponsor', trim(p_payment_reference), g, trim(p_sponsor)
    from generate_series(1, p_copies) g
  on conflict (source, source_ref, seq) do nothing;
  get diagnostics v_added = row_count;
  return v_added;
end;
$$;

-- select * from public.give_one_pool;  /  select * from public.give_one_partner_summary;
create or replace view public.give_one_pool with (security_invoker = true) as
select
  count(*) filter (where status = 'available') as available,
  count(*) filter (where status = 'reserved') as reserved,
  count(*) filter (where status = 'redeemed') as redeemed,
  count(*) filter (where status = 'withdrawn') as withdrawn,
  count(*) filter (where source = 'purchase') as from_purchases,
  count(*) filter (where source = 'sponsor') as from_sponsors
from public.donated_copies;

-- Per partner: counts only. Nobody can see who redeemed a code.
create or replace view public.give_one_partner_summary with (security_invoker = true) as
select
  p.name,
  p.kind,
  count(c.id) as codes_issued,
  count(c.id) filter (where c.status = 'issued' and c.expires_at > now()) as unused,
  count(c.id) filter (where c.status in ('redeeming', 'redeemed')) as redeemed,
  count(c.id) filter (where c.status = 'expired' or (c.status = 'issued' and c.expires_at <= now())) as expired
from public.give_one_partners p
left join public.patient_codes c on c.partner_id = p.id
group by p.id, p.name, p.kind;

revoke all on public.give_one_pool, public.give_one_partner_summary from anon;
grant select on public.give_one_pool, public.give_one_partner_summary to authenticated;

-- Function access ------------------------------------------------------------------------------------
revoke all on function
  private.hmac_hex(text),
  private.random_code(),
  private.normalize_code(text),
  private.rate_limit_hit(text, text, integer, integer),
  public.book_record_payment(text, text, text, text, integer, text, timestamptz, text, text, integer, boolean),
  public.book_flag_payment(text, text, integer, text, text, timestamptz),
  public.give_one_refund(text),
  public.give_one_release_expired(),
  public.give_one_redeem_begin(text, text, text),
  public.give_one_delivery_claim(uuid),
  public.give_one_delivery_done(uuid, boolean),
  public.give_one_purge(),
  public.give_one_rate_limit(text, text, integer, integer),
  public.give_one_public_stats(),
  public.admin_add_partner(text, text, text),
  public.admin_issue_codes(uuid, integer, integer),
  public.admin_add_sponsored_copies(text, text, integer)
from public, anon, authenticated;

grant execute on function
  public.book_record_payment(text, text, text, text, integer, text, timestamptz, text, text, integer, boolean),
  public.book_flag_payment(text, text, integer, text, text, timestamptz),
  public.give_one_refund(text),
  public.give_one_release_expired(),
  public.give_one_redeem_begin(text, text, text),
  public.give_one_delivery_claim(uuid),
  public.give_one_delivery_done(uuid, boolean),
  public.give_one_purge(),
  public.give_one_rate_limit(text, text, integer, integer),
  public.give_one_public_stats(),
  -- Also callable with the service-role key (which already has full database access), so a server-side
  -- script can run them. Never with the public anon key.
  public.admin_add_partner(text, text, text),
  public.admin_issue_codes(uuid, integer, integer),
  public.admin_add_sponsored_copies(text, text, integer)
to service_role;

-- The sales page reads the public total (null until 25 copies have been redeemed).
grant execute on function public.give_one_public_stats() to anon, authenticated;

-- Hourly housekeeping, if pg_cron is available (Dashboard -> Database -> Extensions -> pg_cron).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('give-one-purge', '17 * * * *', 'select public.give_one_purge()');
  else
    raise notice 'pg_cron is not available: run "select public.give_one_purge();" daily, or enable pg_cron and re-run this block.';
  end if;
exception when others then
  raise notice 'Could not schedule give_one_purge (%). Enable pg_cron, then run: select cron.schedule(''give-one-purge'', ''17 * * * *'', ''select public.give_one_purge()'');', sqlerrm;
end;
$$;
