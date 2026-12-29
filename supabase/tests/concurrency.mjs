// Concurrency checks on a REAL Postgres: the Supabase TEST project (never production).
//   node supabase/tests/concurrency.mjs
//
// Proves what PGlite (one connection) cannot:
//   1. Two people redeeming the same code at the same moment: exactly one succeeds.
//   2. Many simultaneous redemptions of different codes: each copy is used once.
//   3. Two code batches issued at the same moment from a small pool: never more codes than copies.
//   4. The same payment recorded by many requests at once (webhook + browser): one order, one copy.
//
// Needs, in .env.test.local (gitignored) or the environment:
//   SUPABASE_TEST_URL, SUPABASE_TEST_SERVICE_ROLE_KEY
// It writes test rows (partner "Concurrency test", references BOOK-BTD-CONCURRENCY-*, sponsor ref
// CONCURRENCY-*) and leaves them in place so you can inspect them.

import fs from 'node:fs';
import assert from 'node:assert/strict';

const PRODUCTION_REF = 'vamkshnhrolkccasmqpk';

function loadEnvFile(path) {
  if (!fs.existsSync(path)) return;
  for (const line of fs.readFileSync(path, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
loadEnvFile('.env.test.local');

const url = (process.env.SUPABASE_TEST_URL ?? '').replace(/\/$/, '');
const key = process.env.SUPABASE_TEST_SERVICE_ROLE_KEY ?? '';
if (!url || !key) {
  console.error('Set SUPABASE_TEST_URL and SUPABASE_TEST_SERVICE_ROLE_KEY (in .env.test.local).');
  process.exit(1);
}
if (url.includes(PRODUCTION_REF)) {
  console.error('Refusing to run: SUPABASE_TEST_URL points at the PRODUCTION project.');
  process.exit(1);
}

async function rpc(name, args) {
  const res = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const error = new Error(body?.message ?? `HTTP ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return body;
}

const run = Date.now().toString(36).toUpperCase();
let passed = 0;
async function check(name, fn) {
  await fn();
  passed++;
  console.log(`ok - ${name}`);
}

const partner = await rpc('admin_add_partner', { p_name: `Concurrency test ${run}`, p_kind: 'other', p_contact: '' });

await check('same code, 20 simultaneous redemptions: exactly one succeeds', async () => {
  await rpc('admin_add_sponsored_copies', { p_sponsor: 'Concurrency test', p_payment_reference: `CONCURRENCY-${run}-A`, p_copies: 1 });
  const [{ code }] = await rpc('admin_issue_codes', { p_partner_id: partner, p_count: 1, p_ttl_days: 1 });
  const results = await Promise.all(
    Array.from({ length: 20 }, (_, i) => rpc('give_one_redeem_begin', { p_code: code, p_email: `p${i}@example.com`, p_client_key: `cc-a-${run}-${i}` })),
  );
  const outcomes = results.map(r => r[0].result);
  assert.equal(outcomes.filter(r => r === 'ok').length, 1, outcomes.join(','));
  assert.equal(outcomes.filter(r => r === 'rejected').length, 19);
});

await check('30 different codes redeemed at once: each copy used exactly once', async () => {
  await rpc('admin_add_sponsored_copies', { p_sponsor: 'Concurrency test', p_payment_reference: `CONCURRENCY-${run}-B`, p_copies: 30 });
  const codes = await rpc('admin_issue_codes', { p_partner_id: partner, p_count: 30, p_ttl_days: 1 });
  const results = await Promise.all(
    codes.map(({ code }, i) => rpc('give_one_redeem_begin', { p_code: code, p_email: `q${i}@example.com`, p_client_key: `cc-b-${run}-${i}` })),
  );
  assert.equal(results.filter(r => r[0].result === 'ok').length, 30);
  assert.equal(new Set(results.map(r => r[0].code_id)).size, 30);
});

await check('two batches issued at once from a pool of 5: never more codes than copies', async () => {
  // Drain whatever is available first so the pool is exactly 5.
  const pool = await (await fetch(`${url}/rest/v1/give_one_pool?select=available`, { headers: { apikey: key, Authorization: `Bearer ${key}` } })).json();
  if (pool[0].available > 0) await rpc('admin_issue_codes', { p_partner_id: partner, p_count: Number(pool[0].available), p_ttl_days: 1 });
  await rpc('admin_add_sponsored_copies', { p_sponsor: 'Concurrency test', p_payment_reference: `CONCURRENCY-${run}-C`, p_copies: 5 });
  const settled = await Promise.allSettled([
    rpc('admin_issue_codes', { p_partner_id: partner, p_count: 4, p_ttl_days: 1 }),
    rpc('admin_issue_codes', { p_partner_id: partner, p_count: 4, p_ttl_days: 1 }),
  ]);
  const issued = settled.filter(s => s.status === 'fulfilled').map(s => s.value.length);
  assert.deepEqual(issued, [4], `issued: ${JSON.stringify(issued)}`); // one batch of 4; the other refused whole
  const after = await (await fetch(`${url}/rest/v1/give_one_pool?select=available`, { headers: { apikey: key, Authorization: `Bearer ${key}` } })).json();
  assert.equal(Number(after[0].available), 1);
});

await check('one payment recorded by 10 simultaneous requests: one order, one donated copy', async () => {
  const reference = `BOOK-BTD-CONCURRENCY-${run}`;
  const results = await Promise.all(
    Array.from({ length: 10 }, () =>
      rpc('book_record_payment', {
        p_reference: reference, p_email: 'buyer@example.com', p_name: 'Test', p_phone: '', p_amount_kobo: 500000,
        p_currency: 'NGN', p_paid_at: new Date().toISOString(), p_kind: 'standard', p_affiliate_code: null,
        p_affiliate_commission_kobo: null, p_needs_review: false,
      }),
    ),
  );
  assert.equal(results.filter(r => r[0].is_new).length, 1);
  assert.equal(results.filter(r => r[0].donated).length, 1);
});

console.log(`\n${passed} concurrency checks passed against ${new URL(url).host}`);
