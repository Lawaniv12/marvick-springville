// Database tests for supabase/migrations/202612290001_give_one.sql, run on PGlite (Postgres in WASM).
//   npm run test:db
//
// PGlite has a single connection, so these tests prove the logic of each function but NOT behaviour under
// truly simultaneous requests. Run supabase/tests/concurrency.mjs against the Supabase TEST project for that.

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const here = path.dirname(fileURLToPath(import.meta.url));
const migrations = path.join(here, '..', 'migrations');
const read = name => fs.readFileSync(path.join(migrations, name), 'utf8');

// Supabase objects the earlier migrations expect.
const SUPABASE_STUBS = `
  create role anon; create role authenticated; create role service_role;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
`;

let db;

async function fresh() {
  db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec('create extension if not exists pgcrypto;');
  await db.exec(SUPABASE_STUBS);
  for (const name of [
    '202612050001_newsletter_studio.sql',
    '202612060001_book_orders.sql',
    '202612070001_affiliates.sql',
    '202612290001_give_one.sql',
  ]) {
    await db.exec(read(name));
  }
}

const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const all = async (sql, params = []) => (await db.query(sql, params)).rows;

function recordPayment(reference, { kind = 'standard', amount = 500000 } = {}) {
  return one(
    `select * from public.book_record_payment($1, 'buyer@example.com', 'Ada', '', $2, 'NGN', now(), $3, null, null, false)`,
    [reference, amount, kind],
  );
}

async function pool() {
  return one('select * from public.give_one_pool');
}

async function partner() {
  return (await one(`select public.admin_add_partner('Hope Clinic', 'clinic', '') as id`)).id;
}

async function issue(partnerId, count) {
  return all('select * from public.admin_issue_codes($1, $2)', [partnerId, count]);
}

function redeem(code, email = 'patient@example.com', client = '10.0.0.1') {
  return one('select * from public.give_one_redeem_begin($1, $2, $3)', [code, email, client]);
}

before(fresh);

test('a verified purchase adds exactly one donated copy, even when recorded twice (webhook retry)', async () => {
  await fresh();
  const first = await recordPayment('BOOK-BTD-1');
  const again = await recordPayment('BOOK-BTD-1');
  assert.deepEqual(first, { is_new: true, donated: true });
  assert.deepEqual(again, { is_new: false, donated: false });
  assert.equal(Number((await pool()).available), 1);
  assert.equal(Number((await one('select count(*) from public.book_orders')).count), 1);
});

test('a legacy (old-price) order is recorded but adds no donated copy', async () => {
  await fresh();
  const result = await recordPayment('BOOK-BTD-OLD', { kind: 'legacy', amount: 1250000 });
  assert.deepEqual(result, { is_new: true, donated: false });
  assert.equal(Number((await pool()).available), 0);
  assert.equal((await one(`select order_kind from public.book_orders where reference = 'BOOK-BTD-OLD'`)).order_kind, 'legacy');
});

test('a pending checkout is marked paid when its payment is recorded', async () => {
  await fresh();
  await db.query(`insert into public.book_checkouts (reference, email, expected_amount_kobo) values ('BOOK-BTD-PENDING1', 'a@b.co', 500000)`);
  await recordPayment('BOOK-BTD-PENDING1');
  assert.equal((await one(`select status from public.book_checkouts where reference = 'BOOK-BTD-PENDING1'`)).status, 'paid');
});

test('refund withdraws an unused copy; repeating the refund is harmless', async () => {
  await fresh();
  await recordPayment('BOOK-BTD-R1');
  assert.equal((await one(`select public.give_one_refund('BOOK-BTD-R1') as r`)).r, 'withdrawn');
  assert.equal((await one(`select public.give_one_refund('BOOK-BTD-R1') as r`)).r, 'already_withdrawn');
  const p = await pool();
  assert.equal(Number(p.available), 0);
  assert.equal(Number(p.withdrawn), 1);
  assert.ok((await one(`select refunded_at from public.book_orders where reference = 'BOOK-BTD-R1'`)).refunded_at);
});

test('refund keeps a copy that a code has already reserved, and says so', async () => {
  await fresh();
  await recordPayment('BOOK-BTD-R2');
  await issue(await partner(), 1);
  assert.equal((await one(`select public.give_one_refund('BOOK-BTD-R2') as r`)).r, 'kept_reserved');
  assert.equal((await one(`select public.give_one_refund('BOOK-BTD-NOPE') as r`)).r, 'unknown_order');
});

test('codes: one copy per code, readable format, only hashes stored', async () => {
  await fresh();
  for (let i = 0; i < 3; i++) await recordPayment(`BOOK-BTD-C${i}`);
  const codes = await issue(await partner(), 3);
  assert.equal(codes.length, 3);
  for (const { code } of codes) assert.match(code, /^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
  assert.equal(new Set(codes.map(c => c.code)).size, 3);
  const stored = await all('select code_hash from public.patient_codes');
  for (const { code } of codes) {
    assert.ok(!stored.some(s => s.code_hash.includes(code.replace('-', ''))), 'plain code must not be stored');
  }
  const p = await pool();
  assert.equal(Number(p.reserved), 3);
  assert.equal(Number(p.available), 0);
});

test('pool running out: never issues more codes than copies, and issues none on a short pool', async () => {
  await fresh();
  await recordPayment('BOOK-BTD-S1');
  await recordPayment('BOOK-BTD-S2');
  const partnerId = await partner();
  await assert.rejects(issue(partnerId, 3), /Only 2 donated copies are available/);
  assert.equal(Number((await one('select count(*) from public.patient_codes')).count), 0);
  assert.equal((await issue(partnerId, 2)).length, 2);
  await assert.rejects(issue(partnerId, 1), /Only 0 donated copies/);
});

test('redeeming: valid code works once; used, expired and invalid codes are all rejected the same way', async () => {
  await fresh();
  await recordPayment('BOOK-BTD-D1');
  await recordPayment('BOOK-BTD-D2');
  const [a, b] = await issue(await partner(), 2);

  const ok = await redeem(a.code.toLowerCase().replace('-', ' '), 'Patient@Example.com '); // forgiving input
  assert.equal(ok.result, 'ok');
  assert.ok(ok.code_id);

  // Used by someone else
  assert.deepEqual(await redeem(a.code, 'other@example.com'), { result: 'rejected', code_id: null });

  // Expired
  await db.query(`update public.patient_codes set expires_at = now() - interval '1 minute' where status = 'issued'`);
  assert.deepEqual(await redeem(b.code), { result: 'rejected', code_id: null });

  // Invalid
  assert.deepEqual(await redeem('ZZZZ-ZZZZ'), { result: 'rejected', code_id: null });
  assert.deepEqual(await redeem('short'), { result: 'rejected', code_id: null });
  assert.deepEqual(await redeem(b.code, 'not-an-email'), { result: 'rejected', code_id: null });
});

test('an expired unused code returns its copy to the pool', async () => {
  await fresh();
  await recordPayment('BOOK-BTD-E1');
  const partnerId = await partner();
  await issue(partnerId, 1);
  await db.query(`update public.patient_codes set expires_at = now() - interval '1 minute'`);
  assert.equal((await one('select public.give_one_release_expired() as n')).n, 1);
  assert.equal(Number((await pool()).available), 1);
  assert.equal((await one('select status from public.patient_codes')).status, 'expired');
  // The copy can back a new code.
  assert.equal((await issue(partnerId, 1)).length, 1);
});

test('an expired code whose purchase was refunded withdraws the copy instead', async () => {
  await fresh();
  await recordPayment('BOOK-BTD-E2');
  await issue(await partner(), 1);
  assert.equal((await one(`select public.give_one_refund('BOOK-BTD-E2') as r`)).r, 'kept_reserved');
  await db.query(`update public.patient_codes set expires_at = now() - interval '1 minute'`);
  await one('select public.give_one_release_expired()');
  const p = await pool();
  assert.equal(Number(p.available), 0);
  assert.equal(Number(p.withdrawn), 1);
});

test('email failure: same code + same email retries without using a second copy; the email is then deleted', async () => {
  await fresh();
  await recordPayment('BOOK-BTD-F1');
  await recordPayment('BOOK-BTD-F2');
  const [code] = await issue(await partner(), 1);

  const first = await redeem(code.code, 'p@example.com');
  assert.equal(first.result, 'ok');
  assert.equal((await one('select public.give_one_delivery_claim($1) as e', [first.code_id])).e, 'p@example.com');
  // A second claim while the first send is in progress gets nothing (no double email).
  assert.equal((await one('select public.give_one_delivery_claim($1) as e', [first.code_id])).e, null);
  await one('select public.give_one_delivery_done($1, false)', [first.code_id]); // send failed

  // Someone else can't use it; the same person can retry.
  assert.equal((await redeem(code.code, 'x@example.com')).result, 'rejected');
  const retry = await redeem(code.code, 'P@example.com');
  assert.deepEqual(retry, { result: 'retry', code_id: first.code_id });
  assert.equal((await one('select public.give_one_delivery_claim($1) as e', [retry.code_id])).e, 'p@example.com');
  await one('select public.give_one_delivery_done($1, true)', [retry.code_id]); // sent

  const delivery = await one('select email, email_hash, sent_at, attempts from public.code_deliveries');
  assert.equal(delivery.email, null);
  assert.equal(delivery.email_hash, null);
  assert.ok(delivery.sent_at);
  assert.equal(delivery.attempts, 2);
  assert.equal((await one('select status from public.patient_codes')).status, 'redeemed');

  // Only one copy was used; the other is still available.
  const p = await pool();
  assert.equal(Number(p.redeemed), 1);
  assert.equal(Number(p.available), 1);

  // After delivery, the code is used up, even for the same person.
  assert.equal((await redeem(code.code, 'p@example.com')).result, 'rejected');
});

test('emails of undelivered redemptions are deleted after 7 days', async () => {
  await fresh();
  await recordPayment('BOOK-BTD-G1');
  const [code] = await issue(await partner(), 1);
  await redeem(code.code, 'p@example.com');
  await db.query(`update public.code_deliveries set purge_after = now() - interval '1 second'`);
  await one('select public.give_one_purge()');
  const delivery = await one('select email, email_hash from public.code_deliveries');
  assert.deepEqual(delivery, { email: null, email_hash: null });
});

test('rate limit: the 11th attempt from one client in 15 minutes is refused', async () => {
  await fresh();
  for (let i = 0; i < 10; i++) assert.equal((await redeem('ZZZZ-ZZZZ', 'p@example.com', '1.2.3.4')).result, 'rejected');
  assert.equal((await redeem('ZZZZ-ZZZZ', 'p@example.com', '1.2.3.4')).result, 'rate_limited');
  assert.equal((await redeem('ZZZZ-ZZZZ', 'p@example.com', '5.6.7.8')).result, 'rejected'); // other clients unaffected
  const stored = await all('select key_hash from private.rate_limits');
  assert.ok(stored.every(r => !r.key_hash.includes('1.2.3.4')), 'IP addresses are stored only hashed');
});

test('sponsored copies are added once per payment reference', async () => {
  await fresh();
  assert.equal((await one(`select public.admin_add_sponsored_copies('Acme', 'TRF-1', 5) as n`)).n, 5);
  assert.equal((await one(`select public.admin_add_sponsored_copies('Acme', 'TRF-1', 5) as n`)).n, 0);
  assert.equal(Number((await pool()).from_sponsors), 5);
});

test('public total stays hidden until 25 copies have been redeemed', async () => {
  await fresh();
  await one(`select public.admin_add_sponsored_copies('Acme', 'TRF-2', 30)`);
  const codes = await issue(await partner(), 25);
  for (const [i, { code }] of codes.entries()) {
    if (i === 24) assert.deepEqual(await one('select * from public.give_one_public_stats()'), { copies_funded: null, copies_redeemed: null });
    const r = await redeem(code, `p${i}@example.com`, `client-${i}`);
    assert.equal(r.result, 'ok');
  }
  const stats = await one('select * from public.give_one_public_stats()');
  assert.equal(Number(stats.copies_funded), 30);
  assert.equal(Number(stats.copies_redeemed), 25);
});

test('flagged payments are kept for review and counted on repeat', async () => {
  await fresh();
  await one(`select public.book_flag_payment('BOOK-BTD-W', 'amount_mismatch', 100, 'NGN', 'a@b.co', now())`);
  await one(`select public.book_flag_payment('BOOK-BTD-W', 'amount_mismatch', 100, 'NGN', 'a@b.co', now())`);
  const row = await one('select reason, seen_count from public.book_payment_reviews');
  assert.deepEqual(row, { reason: 'amount_mismatch', seen_count: 2 });
});

test('the API roles cannot call admin functions or read code deliveries', async () => {
  await fresh();
  const privileges = await one(`
    select
      has_function_privilege('anon', 'public.admin_issue_codes(uuid, integer, integer)', 'execute') as anon_issue,
      has_function_privilege('authenticated', 'public.admin_issue_codes(uuid, integer, integer)', 'execute') as auth_issue,
      has_function_privilege('anon', 'public.give_one_redeem_begin(text, text, text)', 'execute') as anon_redeem,
      has_function_privilege('anon', 'public.give_one_public_stats()', 'execute') as anon_stats,
      has_table_privilege('authenticated', 'public.code_deliveries', 'select') as auth_deliveries`);
  assert.deepEqual(privileges, {
    anon_issue: false,
    auth_issue: false,
    anon_redeem: false,
    anon_stats: true,
    auth_deliveries: false,
  });
});

test('rollback removes everything and the migration can be applied again', async () => {
  await fresh();
  await recordPayment('BOOK-BTD-RB');
  await db.exec(read('202612290001_give_one_rollback.sql'));
  const left = await one(`select to_regclass('public.donated_copies') as t, to_regnamespace('private') as s`);
  assert.deepEqual(left, { t: null, s: null });
  const cols = await all(`select column_name from information_schema.columns where table_name = 'book_orders' and column_name in ('order_kind', 'refunded_at')`);
  assert.equal(cols.length, 0);
  assert.equal(Number((await one('select count(*) from public.book_orders')).count), 1, 'orders are kept');
  await db.exec(read('202612290001_give_one.sql'));
  assert.ok((await one(`select to_regclass('public.donated_copies') as t`)).t);
});
