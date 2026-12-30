import http from 'node:http';
import { createReadStream, existsSync, readFileSync, appendFileSync, chmodSync, statSync, writeFileSync } from 'node:fs';
import { createHmac, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import path from 'node:path';

const ROOT = import.meta.dirname;
if (process.env.SKIP_DOTENV !== '1' && existsSync(path.join(ROOT, '.env'))) process.loadEnvFile(path.join(ROOT, '.env'));
if (!process.env.ADMIN_PASSWORD) {
  process.env.ADMIN_PASSWORD = randomBytes(9).toString('base64url');
  const f = path.join(ROOT, '.env');
  appendFileSync(f, `\nADMIN_PASSWORD=${process.env.ADMIN_PASSWORD}\n`);
  chmodSync(f, 0o600);
  console.log('Created an admin password. It is saved in .env');
}
const { db, UPLOAD_DIR, products, product, zones, getSetting, setSetting, orderByToken, orderById, orders, tx } = await import('./lib/db.js');
const { quote, createOrder, methodLabel, Bad } = await import('./lib/orders.js');
const { countries } = await import('./lib/countries.js');
const { rates, refresh } = await import('./lib/rates.js');
const { CATEGORIES, SIZES, STATUSES } = await import('./lib/shop.js');
const pay = await import('./lib/paystack.js');
const V = await import('./lib/views.js');

const PORT = Number(process.env.PORT || 3000);
const BASE = (process.env.BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const isLive = () => getSetting('live') === '1';

/* ---------- helpers ---------- */
const HEAD = {
  'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'DENY',
  'content-security-policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};
const send = (res, status, body, type = 'text/html; charset=utf-8', extra = {}) => { res.writeHead(status, { ...HEAD, 'content-type': type, 'cache-control': 'no-store', ...extra }); res.end(body); };
const json = (res, data, status = 200, extra) => send(res, status, JSON.stringify(data), 'application/json', extra);
const page = (res, o, status = 200) => send(res, status, V.layout({ live: isLive(), base: BASE, ...o }), undefined, o.noindex ? { 'referrer-policy': 'no-referrer' } : {});

async function raw(req, max) {
  const chunks = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > max) throw new Bad('That is too large to upload.', 413); chunks.push(c); }
  return Buffer.concat(chunks);
}
async function body(req) {
  if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new Bad('Expected JSON.', 415);
  let v; try { v = JSON.parse(await raw(req, 100e3)); } catch (e) { if (e instanceof Bad) throw e; throw new Bad('That request could not be read.'); }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Bad('That request could not be read.');
  return v;
}
const ip = (req) => (process.env.TRUST_PROXY === '1' && req.headers['x-forwarded-for']?.split(',').pop().trim()) || req.socket.remoteAddress;
const hits = new Map();
function limit(req, name, max, mins) {
  const k = `${name}|${ip(req)}`, now = Date.now(), h = hits.get(k);
  if (!h || h.until < now) hits.set(k, { n: 1, until: now + mins * 60e3 });
  else if (++h.n > max) throw new Bad('Too many attempts. Wait a few minutes and try again.', 429);
}
setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (h.until < now) hits.delete(k); }, 60e3).unref();

const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain' };
function file(res, dir, rel) {
  const f = path.join(dir, rel);
  if (!f.startsWith(dir + path.sep) || !TYPES[path.extname(f)] || !existsSync(f) || !statSync(f).isFile()) return false;
  const long = /\.(woff2|jpg|png|webp)$/.test(f);
  res.writeHead(200, { ...HEAD, 'content-type': TYPES[path.extname(f)], 'content-length': statSync(f).size, 'cache-control': long ? 'public, max-age=604800' : 'no-cache' });
  createReadStream(f).pipe(res);
  return true;
}

/* ---------- admin session: signed cookie, invalid if the password changes ---------- */
const sha = (s) => createHash('sha256').update(String(s)).digest();
if (!getSetting('secret')) setSetting('secret', randomBytes(32).toString('hex'));
const sign = (exp) => createHmac('sha256', getSetting('secret') + process.env.ADMIN_PASSWORD).update(`admin.${exp}`).digest('hex');
const cookie = (v, age) => `pmp_admin=${v}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${BASE.startsWith('https') ? '; Secure' : ''}`;
function isAdmin(req) {
  const [exp, sig] = (/(?:^|;\s*)pmp_admin=([^;]+)/.exec(req.headers.cookie || '')?.[1] || '').split('.');
  return !!sig && Number(exp) > Date.now() && timingSafeEqual(sha(sig), sha(sign(exp)));
}

/* ---------- admin validation ---------- */
const int = (v, label, max = 5e6) => { if (!Number.isInteger(v) || v < 0 || v > max) throw new Bad(`${label} must be a whole number.`); return v; };
function cleanProduct(b) {
  const name = String(b.name || '').trim().slice(0, 100);
  if (!name) throw new Bad('Give the product a name.');
  if (!Object.hasOwn(CATEGORIES, b.category)) throw new Bad('Choose a category.');
  if (!Array.isArray(b.sizes) || b.sizes.some((s) => !SIZES.includes(s))) throw new Bad('Choose sizes from the list.');
  if (int(b.price, 'Price') < 1) throw new Bad('Enter a price.');
  if (!/^\/(products|uploads)\/[\w-]+\.(jpg|png|webp)$/.test(b.image || '')) throw new Bad('Add a photo.');
  return { name, category: b.category, description: String(b.description || '').trim().slice(0, 1000), price: b.price, sizes: JSON.stringify(SIZES.filter((s) => b.sizes.includes(s))), image: b.image, visible: b.visible ? 1 : 0 };
}
const kind = (b) => (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'jpg' : b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' ? 'png' : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : null);

async function admin(req, res, p) {
  if (req.method !== 'GET' && req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) throw new Bad('Not allowed.', 403);
  const r = `${req.method} ${p}`;
  if (r === 'POST /api/admin/login') {
    limit(req, 'login', 10, 15);
    if (!timingSafeEqual(sha((await body(req)).password), sha(process.env.ADMIN_PASSWORD))) throw new Bad('That password isn’t right.', 401);
    const exp = Date.now() + 7 * 86400e3;
    return json(res, { ok: true }, 200, { 'set-cookie': cookie(`${exp}.${sign(exp)}`, 7 * 86400) });
  }
  if (!isAdmin(req)) throw new Bad('Sign in to continue.', 401);
  if (r === 'POST /api/admin/logout') return json(res, { ok: true }, 200, { 'set-cookie': cookie('', 0) });
  if (r === 'GET /api/admin/data') return json(res, {
    live: isLive(), paystackKey: !!process.env.PAYSTACK_SECRET_KEY, categories: CATEGORIES, sizes: SIZES, statuses: STATUSES, products: products(true), zones: zones(),
    orders: orders().map((o) => ({ ...o, methodLabel: methodLabel(o.method) })), countries: Object.fromEntries(countries.map((c) => [c.code, c.name])),
  });
  if (r === 'POST /api/admin/live') { setSetting('live', (await body(req)).live ? 1 : 0); return json(res, { ok: true }); }
  if (r === 'POST /api/admin/zones') {
    const { zones: list } = await body(req);
    if (!Array.isArray(list)) throw new Bad('No rates sent.');
    tx(() => { for (const z of list) db.prepare('UPDATE zones SET first_item=?, extra_item=? WHERE id=?').run(int(z.first_item, 'Rate'), int(z.extra_item, 'Rate'), String(z.id)); });
    return json(res, { ok: true });
  }
  if (r === 'POST /api/admin/upload') {
    const b = await raw(req, 8e6), ext = kind(b);
    if (!ext) throw new Bad('Use a JPG, PNG or WebP photo.');
    const f = `${randomBytes(10).toString('hex')}.${ext}`;
    writeFileSync(path.join(UPLOAD_DIR, f), b);
    return json(res, { image: `/uploads/${f}` });
  }
  if (r === 'POST /api/admin/products') {
    const v = cleanProduct(await body(req));
    const s = v.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
    const slug = db.prepare('SELECT 1 FROM products WHERE slug=?').get(s) ? `${s}-${randomBytes(3).toString('hex')}` : s;
    db.prepare('INSERT INTO products (slug,name,category,description,price,sizes,image,visible) VALUES (?,?,?,?,?,?,?,?)').run(slug, ...Object.values(v));
    return json(res, { ok: true, slug });
  }
  let m;
  if (req.method === 'PUT' && (m = /^\/api\/admin\/products\/(\d+)$/.exec(p))) {
    const v = cleanProduct(await body(req));
    const x = db.prepare('UPDATE products SET name=?,category=?,description=?,price=?,sizes=?,image=?,visible=? WHERE id=?').run(...Object.values(v), Number(m[1]));
    if (!x.changes) throw new Bad('Product not found.', 404);
    return json(res, { ok: true });
  }
  if (req.method === 'PUT' && (m = /^\/api\/admin\/orders\/(\d+)$/.exec(p))) {
    const b = await body(req), o = orderById(Number(m[1]));
    if (!o) throw new Bad('Order not found.', 404);
    if (b.status !== undefined && !STATUSES.includes(b.status)) throw new Bad('Unknown status.');
    const paid = b.paid === undefined ? o.paid_at : b.paid ? o.paid_at || new Date().toISOString() : null;
    db.prepare('UPDATE orders SET status=?, paid_at=? WHERE id=?').run(b.status ?? o.status, paid, o.id);
    return json(res, { ok: true });
  }
  throw new Bad('Not found.', 404);
}

/* ---------- routes ---------- */
async function route(req, res) {
  const url = new URL(req.url, 'http://x');
  let p; try { p = decodeURIComponent(url.pathname); } catch { throw new Bad('Not found.', 404); }
  if (p.includes('\0')) throw new Bad('Not found.', 404);
  if (p.startsWith('/api/admin/')) return admin(req, res, p);
  let m;

  if (req.method === 'POST') {
    if (p === '/api/quote') return json(res, quote(await body(req)));
    if (p === '/api/orders') {
      limit(req, 'order', 30, 60);
      const o = createOrder(await body(req));
      return json(res, { url: `/order/${o.token}`, token: o.token, number: o.number }, 201);
    }
    if ((m = /^\/api\/orders\/([\w-]{24})\/pay$/.exec(p))) {
      limit(req, 'pay', 20, 60);
      const o = orderByToken(m[1]);
      if (!o) throw new Bad('Order not found.', 404);
      if (!pay.enabled() || o.paid_at || o.status === 'cancelled') throw new Bad('This order can’t be paid online. Message us on WhatsApp.', 409);
      try { return json(res, { url: await pay.start(o, BASE) }); } catch (e) { console.error(e.message); throw new Bad('Online payment isn’t responding. Try again, or arrange it on WhatsApp.', 502); }
    }
    if (p === '/api/paystack/webhook') {
      const b = await raw(req, 1e6);
      if (!pay.validSignature(b, req.headers['x-paystack-signature'])) throw new Bad('Bad signature.', 401);
      const ev = JSON.parse(b);
      if (ev.event === 'charge.success') await pay.confirm(ev.data?.reference);
      return json(res, { ok: true });
    }
    throw new Bad('Not found.', 404);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') throw new Bad('Method not allowed.', 405);

  if (p === '/') {
    const all = products(), c = url.searchParams.get('category'), category = Object.hasOwn(CATEGORIES, c ?? '') ? c : null;
    return page(res, { title: category ? `${CATEGORIES[category]} | PMP Fashion` : 'PMP Fashion | Women’s wear from Nairobi', image: all[0]?.image, body: V.home({ all, category, list: category ? all.filter((x) => x.category === category) : all }) });
  }
  if ((m = /^\/product\/([a-z0-9-]+)$/.exec(p))) {
    const x = product(m[1]);
    if (x) {
      const others = products().filter((o) => o.id !== x.id);
      const more = [...others.filter((o) => o.category === x.category), ...others.filter((o) => o.category !== x.category)].slice(0, 4);
      return page(res, { title: `${x.name} | PMP Fashion`, description: x.description, image: x.image, body: V.productPage(x, more, BASE) });
    }
  }
  if (p === '/checkout') return page(res, { title: 'Checkout | PMP Fashion', bare: true, noindex: true, body: V.checkout(pay.enabled()) });
  if (p === '/delivery') return page(res, { title: 'Delivery | PMP Fashion', body: V.delivery(zones()) });
  if (p === '/api/config') return json(res, {
    products: Object.fromEntries(products().map((x) => [x.slug, { name: x.name, price: x.price, image: x.image, sizes: x.sizes }])),
    countries: Object.fromEntries(countries.map((c) => [c.code, [c.name, c.zone, c.currency]])), zones: Object.fromEntries(zones().map((z) => [z.id, [z.first_item, z.extra_item]])), rates: rates(),
  });
  if ((m = /^\/order\/([\w-]{24})$/.exec(p))) {
    const o = orderByToken(m[1]);
    if (o) return page(res, { title: `Order ${o.number} | PMP Fashion`, bare: true, noindex: true, body: V.orderPage(o, { online: pay.enabled(), base: BASE, failed: url.searchParams.has('unpaid') }) });
  }
  if (p === '/pay/callback') {
    let id = null; const ref = url.searchParams.get('reference') || '';
    try { id = await pay.confirm(ref); } catch (e) { console.error(e.message); id = db.prepare('SELECT order_id FROM payments WHERE reference=?').get(ref)?.order_id; }
    const o = id && orderById(id);
    if (o) return send(res, 302, '', undefined, { location: `/order/${o.token}${o.paid_at ? '' : '?unpaid'}` });
  }
  if (p === '/admin') return send(res, 200, readFileSync(path.join(ROOT, 'public/admin.html')));
  if (p === '/robots.txt') return send(res, 200, `User-agent: *\nDisallow: /admin\nDisallow: /order/\nDisallow: /checkout\nSitemap: ${BASE}/sitemap.xml\n`, 'text/plain');
  if (p === '/sitemap.xml') return send(res, 200, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/delivery', ...products().map((x) => `/product/${x.slug}`)].map((u) => `<url><loc>${V.esc(BASE + u)}</loc></url>`).join('')}</urlset>`, 'application/xml');
  if (p.startsWith('/uploads/') && file(res, UPLOAD_DIR, p.slice(9))) return;
  if (file(res, path.join(ROOT, 'public'), p)) return;
  page(res, { title: 'Page not found | PMP Fashion', noindex: true, body: V.message('We can’t find that page', 'It may have sold out or moved.') }, 404);
}

// On the very first start, give exchange rates a moment to arrive before opening.
if (!getSetting('rates_at') && process.env.NO_RATES !== '1') await Promise.race([refresh(), new Promise((r) => setTimeout(r, 3000))]);

export const server = http.createServer(async (req, res) => {
  try { await route(req, res); } catch (e) {
    if (!(e instanceof Bad)) console.error(e);
    if (res.headersSent) return res.destroy();
    const status = e.status || 500, msg = e instanceof Bad ? e.message : 'Something went wrong on our side. Please try again.';
    if (req.url.startsWith('/api/')) json(res, { error: msg, field: e.field }, status, status === 413 ? { connection: 'close' } : {});
    else send(res, status, V.layout({ title: 'PMP Fashion', live: isLive(), base: BASE, noindex: true, body: V.message('That didn’t work', msg) }));
  }
});
server.listen(PORT, () => console.log(`PMP Fashion is running at ${BASE}  (shop admin: ${BASE}/admin)`));
rates();
