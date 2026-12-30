import { randomBytes } from 'node:crypto';
import { db, product, zones, orderById } from './db.js';
import { byCode } from './countries.js';

export class Bad extends Error { constructor(msg, status = 400, field) { super(msg); this.status = status; this.field = field; } }

const METHODS = { nairobi: 'Nairobi delivery by Uber Send or Bolt', pickup: 'Pickup in Westland, Nairobi', kenya: 'Delivery within Kenya', courier: 'International courier' };
export const methodLabel = (m) => METHODS[m] || m;

// Prices always come from the database, never from the browser.
export function quote({ items, country, method }) {
  const c = byCode.get(country);
  if (!c) throw new Bad('Choose the country we are delivering to.', 400, 'country');
  if (!Array.isArray(items) || !items.length) throw new Bad('Your bag is empty.');
  if (items.length > 40) throw new Bad('That is a lot of items. Please order on WhatsApp instead.');
  const merged = new Map();
  for (const it of items) {
    const p = product(String(it?.slug));
    const qty = Number(it?.qty);
    if (!p) throw new Bad('An item in your bag is no longer available. Remove it to continue.', 409);
    if (!p.sizes.includes(it.size)) throw new Bad(`${p.name} is no longer available in size ${String(it.size).slice(0, 8)}.`, 409);
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) throw new Bad('Choose a quantity between 1 and 20.');
    const key = `${p.slug}|${it.size}`;
    const line = merged.get(key) || { slug: p.slug, name: p.name, image: p.image, size: it.size, price: p.price, qty: 0 };
    line.qty += qty;
    if (line.qty > 20) throw new Bad('Choose a quantity between 1 and 20.');
    merged.set(key, line);
  }
  const lines = [...merged.values()];
  const allowed = country === 'KE' ? ['nairobi', 'pickup', 'kenya'] : ['courier'];
  const m = allowed.includes(method) ? method : allowed[0];
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const z = zones().find((x) => x.id === c.zone);
  const shipping = m === 'nairobi' || m === 'pickup' ? 0 : z.first_item + (count - 1) * z.extra_item;
  const subtotal = lines.reduce((n, l) => n + l.qty * l.price, 0);
  return { items: lines, method: m, subtotal, shipping, total: subtotal + shipping };
}

const text = (v, max) => String(v ?? '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, max);

export function createOrder(b) {
  const need = (field, max, msg) => { const v = text(b[field], max); if (!v) throw new Bad(msg, 400, field); return v; };
  const q = quote(b);
  const name = need('name', 120, 'Enter your full name.');
  const email = need('email', 200, 'Enter your email address.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Bad('Check your email address. It should look like name@example.com.', 400, 'email');
  const phone = need('phone', 40, 'Enter a phone or WhatsApp number.');
  if (phone.replace(/\D/g, '').length < 7) throw new Bad('Check your phone number. Include the country code, such as +254.', 400, 'phone');
  const address = q.method === 'pickup' ? {} : {
    line1: need('line1', 200, 'Enter the delivery address.'),
    line2: text(b.line2, 200),
    city: q.method === 'nairobi' ? 'Nairobi' : need('city', 100, 'Enter the town or city.'),
    region: text(b.region, 100), postcode: text(b.postcode, 30),
  };
  if (b.expectedTotal !== q.total) throw new Bad('Prices changed while you were checking out. Review the new total, then place your order again.', 409, 'total');
  const token = randomBytes(18).toString('base64url');
  const r = db.prepare(`INSERT INTO orders (token,created_at,payment_method,name,email,phone,country,method,address,notes,items,subtotal,shipping,total)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(token, new Date().toISOString(), b.payment === 'paystack' ? 'paystack' : 'whatsapp', name, email, phone,
    b.country, q.method, JSON.stringify(address), text(b.notes, 500), JSON.stringify(q.items), q.subtotal, q.shipping, q.total);
  return orderById(r.lastInsertRowid);
}
