import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(import.meta.dirname, '../data'));
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
mkdirSync(UPLOAD_DIR, { recursive: true });

export const db = new DatabaseSync(path.join(DATA_DIR, 'shop.db'));
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '', price INTEGER NOT NULL, sizes TEXT NOT NULL,
  image TEXT NOT NULL, visible INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS zones (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, first_item INTEGER NOT NULL, extra_item INTEGER NOT NULL, sort INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT UNIQUE NOT NULL, created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new', paid_at TEXT, payment_method TEXT NOT NULL,
  name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL, country TEXT NOT NULL, method TEXT NOT NULL,
  address TEXT NOT NULL, notes TEXT NOT NULL, items TEXT NOT NULL,
  subtotal INTEGER NOT NULL, shipping INTEGER NOT NULL, total INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS payments (
  reference TEXT PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id), amount INTEGER NOT NULL, created_at TEXT NOT NULL);
`);

export function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
export const getSetting = (k) => db.prepare('SELECT value FROM settings WHERE key=?').get(k)?.value;
export const setSetting = (k, v) => db.prepare('INSERT INTO settings VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, String(v));

// First-run catalogue. PRICES, SIZES AND DELIVERY RATES ARE SAMPLES: correct them in /admin.
if (!getSetting('seeded')) tx(() => {
  const p = db.prepare('INSERT INTO products (slug,name,category,description,price,sizes,image) VALUES (?,?,?,?,?,?,?)');
  const sizes = JSON.stringify(['S', 'M', 'L', 'XL']);
  for (const [slug, name, cat, price, desc] of [
    ['black-corset-gown', 'Black corset gown', 'evening', 6500, 'Floor-length and fitted, with wide straps, a corset-seamed bodice, a draped waist and a thigh-high side slit.'],
    ['garden-floral-tiered-maxi', 'Garden floral tiered maxi', 'dresses', 4800, 'A halter-neck maxi in blue and pink florals, falling in four loose ruffled tiers.'],
    ['rose-draped-two-piece', 'Rose draped two-piece', 'sets', 5500, 'A plunging halter top with long handkerchief draping, worn over matching wide-leg trousers.'],
    ['sunset-halter-maxi', 'Sunset halter maxi', 'dresses', 4800, 'A sweeping halter maxi in a burnt orange, cream and smoke print. Cut loose all the way down.'],
    ['burgundy-ruffle-hem-gown', 'Burgundy ruffle-hem gown', 'evening', 7500, 'Strapless and smooth through the hip, opening into a pleated skirt with a deep ruffled hem.'],
    ['ivory-cap-sleeve-skater-dress', 'Ivory cap-sleeve skater dress', 'dresses', 3500, 'A short ivory dress with cap sleeves, a round neck, a seamed bodice and a full, flared skirt.'],
    ['sky-stripe-corset-midi', 'Sky stripe corset midi', 'dresses', 5200, 'Bright blue pinstripes with ruffled straps, a sweetheart corset bodice and a full gathered skirt.'],
    ['cocoa-ruffle-mini-dress', 'Cocoa ruffle mini dress', 'dresses', 3800, 'A warm brown mini with tie straps, a smocked bodice and a layered ruffle skirt.'],
    ['plum-smocked-two-piece', 'Plum smocked two-piece', 'sets', 4500, 'A smocked peplum top with ruffled straps and matching cuffed trousers in a fine plum print.'],
    ['side-stripe-lounge-set', 'Side-stripe lounge set', 'sets', 4200, 'An off-shoulder black top and drawstring wide-leg trousers, both with white stripes down the side.'],
    ['light-wash-wide-leg-jeans', 'Light-wash wide-leg jeans', 'denim', 3200, 'High-waisted jeans in a pale blue wash, cut straight and wide from hip to hem.'],
  ]) p.run(slug, name, cat, desc, price, sizes, `/products/${slug}.jpg`);
  const z = db.prepare('INSERT INTO zones VALUES (?,?,?,?,?)');
  [['kenya', 'Kenya, outside Nairobi', 500, 0], ['east_africa', 'East Africa', 2500, 500], ['africa', 'Rest of Africa', 4500, 900],
   ['europe', 'UK and Europe', 5500, 1000], ['north_america', 'USA and Canada', 6500, 1200], ['asia', 'Middle East and Asia', 5500, 1000],
   ['rest', 'Rest of the world', 7500, 1500]].forEach((r, i) => z.run(...r, i));
  setSetting('live', 0);
  setSetting('seeded', 1);
});

const row = (r) => r && { ...r, sizes: JSON.parse(r.sizes), visible: !!r.visible };
export const products = (all = false) => db.prepare(`SELECT * FROM products ${all ? '' : 'WHERE visible=1'} ORDER BY id`).all().map(row);
export const product = (slug) => row(db.prepare('SELECT * FROM products WHERE slug=? AND visible=1').get(slug));
export const zones = () => db.prepare('SELECT * FROM zones ORDER BY sort').all().map((z) => ({ ...z }));
const orderRow = (o) => o && { ...o, items: JSON.parse(o.items), address: JSON.parse(o.address), number: `PMP-${1000 + o.id}` };
export const orderByToken = (t) => orderRow(db.prepare('SELECT * FROM orders WHERE token=?').get(t));
export const orderById = (id) => orderRow(db.prepare('SELECT * FROM orders WHERE id=?').get(id));
export const orders = () => db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 500').all().map(orderRow);
