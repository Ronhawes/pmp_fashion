import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const dir = mkdtempSync(path.join(tmpdir(), 'pmp-'));
Object.assign(process.env, { SKIP_DOTENV: '1', DATA_DIR: dir, ADMIN_PASSWORD: 'test-pass', PORT: '4555', BASE_URL: 'http://localhost:4555', NO_RATES: '1', PAYSTACK_SECRET_KEY: 'sk_test_x', PAYSTACK_API: 'http://localhost:4556', TRUST_PROXY: '' });
const U = 'http://localhost:4555';
let server, fake, cookie, paid = {}, started = {};
const call = async (m, p, b, h = {}) => { const r = await fetch(U + p, { method: m, redirect: 'manual', headers: { ...(b ? { 'content-type': 'application/json' } : {}), ...h }, body: b && (typeof b === 'string' ? b : JSON.stringify(b)) }); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { /* html */ } return { status: r.status, j, t, r }; };
const items = [{ slug: 'black-corset-gown', size: 'M', qty: 2 }];
const base = { items, name: 'Test Buyer', email: 'buyer@example.com', phone: '+44 7700 900000', line1: '1 High St', city: 'London', postcode: 'E1', country: 'GB' };

before(async () => {
  fake = http.createServer(async (q, s) => {
    let b = ''; for await (const c of q) b += c;
    s.setHeader('content-type', 'application/json');
    if (q.url === '/transaction/initialize') { const d = JSON.parse(b); started[d.reference] = d; return s.end(JSON.stringify({ status: true, data: { authorization_url: `https://checkout.test/${d.reference}` } })); }
    const ref = q.url.split('/').pop();
    s.end(JSON.stringify({ status: true, data: { reference: ref, currency: 'KES', amount: started[ref].amount, status: 'abandoned', ...paid[ref] } }));
  }).listen(4556);
  ({ server } = await import('../server.js'));
  if (!server.listening) await new Promise((r) => server.once('listening', r));
});
after(() => { server.close(); server.closeAllConnections(); fake.close(); fake.closeAllConnections(); rmSync(dir, { recursive: true }); });

test('pages render', async () => {
  for (const p of ['/', '/?category=sets', '/product/black-corset-gown', '/checkout', '/delivery', '/admin', '/sitemap.xml', '/robots.txt']) assert.equal((await call('GET', p)).status, 200, p);
  for (const p of ['/product/nope', '/order/aaaaaaaaaaaaaaaaaaaaaaaa', '/../server.js', '/%2e%2e%2f.env', '/uploads/..%2fshop.db']) assert.equal((await call('GET', p)).status, 404, p);
});
test('every country gets a delivery quote', async () => {
  const { j } = await call('GET', '/api/config');
  assert.ok(Object.keys(j.countries).length > 230);
  for (const c of Object.keys(j.countries)) assert.equal((await call('POST', '/api/quote', { items, country: c })).status, 200, c);
});
test('quotes use server prices and delivery rules', async () => {
  const q = async (country, method) => (await call('POST', '/api/quote', { items: [{ ...items[0], price: 1 }], country, method })).j;
  assert.deepEqual([(await q('GB')).subtotal, (await q('GB')).shipping], [13000, 6500]);
  assert.equal((await q('KE', 'nairobi')).shipping, 0);
  assert.equal((await q('KE', 'kenya')).shipping, 500);
  assert.equal((await q('GB', 'pickup')).shipping, 6500, 'no free pickup from abroad');
  for (const qty of [0, -1, 1.5, 21, '2x']) assert.equal((await call('POST', '/api/quote', { items: [{ ...items[0], qty }], country: 'GB' })).status, 400);
});
test('orders validate, save and escape input', async () => {
  assert.equal((await call('POST', '/api/orders', { ...base, email: 'x', expectedTotal: 19500 })).j.field, 'email');
  assert.equal((await call('POST', '/api/orders', { ...base, expectedTotal: 1 })).status, 409);
  const o = await call('POST', '/api/orders', { ...base, line1: '<script>x</script>', expectedTotal: 19500 });
  assert.equal(o.status, 201);
  const pg = await call('GET', o.j.url);
  assert.ok(pg.t.includes('KSh 19,500') && !pg.t.includes('<script>x') && pg.t.includes('wa.me/254181117288'));
});
test('admin is protected and can edit the shop', async () => {
  assert.equal((await call('GET', '/api/admin/data')).status, 401);
  assert.equal((await call('POST', '/api/admin/login', { password: 'no' })).status, 401);
  const l = await call('POST', '/api/admin/login', { password: 'test-pass' });
  cookie = l.r.headers.get('set-cookie').split(';')[0];
  const d = (await call('GET', '/api/admin/data', null, { cookie })).j;
  assert.equal(d.orders.length, 1);
  assert.equal((await call('POST', '/api/admin/live', { live: true }, { cookie, origin: 'https://evil.test' })).status, 403);
  const p = d.products.find((x) => x.slug === 'light-wash-wide-leg-jeans');
  assert.equal((await call('PUT', `/api/admin/products/${p.id}`, { ...p, price: 9999, sizes: [] }, { cookie })).status, 200);
  assert.ok((await call('GET', `/product/${p.slug}`)).t.includes('sold out'));
  assert.equal((await call('POST', '/api/admin/upload', '<svg/>', { cookie })).status, 400);
});
test('online payment: off in preview, then only Paystack can mark an order paid', async () => {
  const o = (await call('POST', '/api/orders', { ...base, payment: 'paystack', expectedTotal: 19500 })).j;
  assert.equal((await call('POST', `/api/orders/${o.token}/pay`, {})).status, 409);
  await call('POST', '/api/admin/live', { live: true }, { cookie });
  const isPaid = async () => (await call('GET', o.url)).t.includes('Paid. Thank you!');
  const ref = (await call('POST', `/api/orders/${o.token}/pay`, {})).j.url.split('/').pop();
  assert.deepEqual([started[ref].amount, started[ref].currency], [1950000, 'KES']);
  await call('GET', `/pay/callback?reference=${ref}`); assert.equal(await isPaid(), false, 'abandoned');
  paid[ref] = { status: 'success', amount: 100 };
  await call('GET', `/pay/callback?reference=${ref}`); assert.equal(await isPaid(), false, 'underpaid');
  paid[ref] = { status: 'success' };
  const ev = JSON.stringify({ event: 'charge.success', data: { reference: ref } });
  assert.equal((await call('POST', '/api/paystack/webhook', ev, { 'x-paystack-signature': 'bad' })).status, 401);
  assert.equal(await isPaid(), false);
  assert.equal((await call('POST', '/api/paystack/webhook', ev, { 'x-paystack-signature': createHmac('sha512', 'sk_test_x').update(ev).digest('hex') })).status, 200);
  assert.equal(await isPaid(), true);
});
