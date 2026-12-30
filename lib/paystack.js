import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { db, getSetting } from './db.js';

const key = () => process.env.PAYSTACK_SECRET_KEY || '';
const api = () => process.env.PAYSTACK_API || 'https://api.paystack.co';
// Online payment stays off until the owner confirms the sample prices in /admin.
export const enabled = () => !!key() && getSetting('live') === '1';

async function call(path, body) {
  const r = await fetch(api() + path, {
    method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(15000),
    headers: { authorization: `Bearer ${key()}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.status) throw new Error(`Paystack: ${j.message || r.status}`);
  return j.data;
}

export async function start(order, baseUrl) {
  const reference = `${order.number}-${randomBytes(6).toString('hex')}`;
  const amount = order.total * 100; // Paystack takes cents
  db.prepare('INSERT INTO payments VALUES (?,?,?,?)').run(reference, order.id, amount, new Date().toISOString());
  const d = await call('/transaction/initialize', { email: order.email, amount, currency: 'KES', reference, callback_url: `${baseUrl}/pay/callback` });
  return d.authorization_url;
}

// Asks Paystack directly, so neither a forged redirect nor a forged webhook can mark an order paid.
export async function confirm(reference) {
  const p = db.prepare('SELECT * FROM payments WHERE reference=?').get(String(reference));
  if (!p) return null;
  const d = await call(`/transaction/verify/${encodeURIComponent(p.reference)}`);
  if (d.status === 'success' && d.currency === 'KES' && d.amount >= p.amount && d.reference === p.reference)
    db.prepare("UPDATE orders SET paid_at=COALESCE(paid_at,?), payment_method='paystack' WHERE id=?").run(new Date().toISOString(), p.order_id);
  return p.order_id;
}

export function validSignature(raw, sig) {
  if (!key() || typeof sig !== 'string') return false;
  const want = Buffer.from(createHmac('sha512', key()).update(raw).digest('hex'));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got);
}
