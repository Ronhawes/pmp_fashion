import { existsSync } from 'node:fs';
import path from 'node:path';
import { shop, wa, CATEGORIES } from './shop.js';
import { countries, byCode } from './countries.js';
import { methodLabel } from './orders.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const kes = (n) => `KSh ${Number(n).toLocaleString('en-KE')}`;
const price = (n) => `<span class="price" data-kes="${n}">${kes(n)}</span>`;
const HELLO = wa('Hi PMP Fashion, I have a question.');
const INSTA = `https://www.instagram.com/${shop.instagram}`;
const icon = (d) => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const waIcon = icon('<path d="M3 21l1.6-4.700A9 9 0 1 1 8 19.700z"/><path d="M9 7.600c-.900.500-1.300 1.500-.900 2.700.900 2.700 2.900 4.700 5.600 5.600 1.200.400 2.200 0 2.700-.900l-2.200-1.600-1.100.900c-1.200-.600-2.100-1.500-2.700-2.700l.900-1.100z" fill="currentColor" stroke-width=".6"/>');
const igIcon = icon('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.200"/><circle cx="17.200" cy="6.800" r=".7" fill="currentColor"/>');
const logo = `<span class="logo"><b>PMP</b><i>Fashion</i></span>`;
const countryOptions = countries.map((c) => `<option value="${c.code}"${c.code === 'KE' ? ' selected' : ''}>${esc(c.name)}</option>`).join('');

export function layout({ title, body, live, description = 'Women’s wear from Nairobi, delivered in Kenya and worldwide.', image, base, bare, noindex }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
${image ? `<meta property="og:image" content="${esc(base + image)}">` : ''}${noindex ? '<meta name="robots" content="noindex">' : ''}
<meta name="theme-color" content="#b5124c"><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/bodoni-moda.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/story.css"><script src="/shop.js" defer></script><script src="/story.js" defer></script></head>
<body><a class="skip" href="#main">Skip to content</a>
${live ? '' : '<p class="preview">Preview: prices and sizes are samples</p>'}
<header class="top"><a href="/" aria-label="PMP Fashion home">${logo}</a>
<nav aria-label="Main">${bare ? '<a href="/#shop">Continue shopping</a>' : '<a href="/#shop">Shop</a><a href="/delivery">Delivery</a><a href="/#contact">Contact</a>'}</nav>
<div class="tools"><label class="ship"><span>Deliver to</span><select data-country aria-label="Deliver to">${countryOptions}</select></label>
${bare ? '' : '<button class="bagbtn" type="button" data-open-bag>Bag <span data-count>0</span></button>'}</div></header>
<main id="main">${body}</main>
<footer><div>${logo}<p>Women’s wear. Online fashion boutique in ${esc(shop.city)}.</p></div>
<div><h2>Visit or pick up</h2><p>${esc(shop.address)}<br>${esc(shop.city)}</p></div>
<div><h2>Talk to us</h2><p><a href="${HELLO}" target="_blank" rel="noopener">WhatsApp</a><br><a href="tel:+${shop.phoneIntl}">Call ${shop.phoneDisplay}</a><br><a href="${INSTA}" target="_blank" rel="noopener">Instagram</a></p></div>
<div><h2>Orders</h2><p><a href="/#shop">Shop all</a><br><a href="/delivery">Delivery and rates</a></p></div>
<p class="fine">Orders are charged in Kenyan shillings. Other currencies are estimates. <a href="https://www.exchangerate-api.com">Rates By Exchange Rate API</a></p></footer>
${bare ? '' : `<a class="wafloat" href="${HELLO}" target="_blank" rel="noopener">${waIcon}<span>Contact me on WhatsApp</span></a>
<dialog class="bag" aria-labelledby="bagh"><div class="baghead"><h2 id="bagh">Your bag</h2><button type="button" data-close-bag>Close</button></div><div data-bag></div></dialog>`}
</body></html>`;
}

const card = (p) => `<li><a class="card" href="/product/${esc(p.slug)}"><span class="ph"><img src="${esc(p.image)}" width="720" height="1080" alt="${esc(p.name)}" loading="lazy"></span>
<h3>${esc(p.name)}</h3>${p.sizes.length ? price(p.price) : '<span class="price">Sold out</span>'}</a></li>`;

// Cut-out photos live in public/cutouts. They are skipped once the owner uploads a different photo.
const cutout = (p) => (p.image === `/products/${p.slug}.jpg` && existsSync(path.join(import.meta.dirname, `../public/cutouts/${p.slug}.webp`)) ? `/cutouts/${p.slug}.webp` : null);
const SCENES = [
  { slug: 'sky-stripe-corset-midi', words: ['Dress', 'up'], bg: '#f9a5bc', fg: '#2b0f19', word: '#b5124c', petal: '#3fb0e0', parts: true },
  { slug: 'sunset-halter-maxi', words: ['Let it', 'flow'], size: [18, 19], bg: '#ffce91', fg: '#4a1604', word: '#e4511f', petal: '#ee6a2c' },
  { slug: 'garden-floral-tiered-maxi', words: ['Go', 'wild'], size: [25, 20], bg: '#0c3f2e', fg: '#ffffff', word: '#ff94b8', petal: '#ff94b8' },
  { slug: 'burgundy-ruffle-hem-gown', words: ['Stay', 'late'], size: [21, 23], bg: '#e78ea9', fg: '#3d0720', word: '#7a1141', petal: '#7a1141' },
];
const TONES = { 'black-corset-gown': '#d4c8d4', 'garden-floral-tiered-maxi': '#ace2c5', 'rose-draped-two-piece': '#f4afbf', 'sunset-halter-maxi': '#ffd095', 'burgundy-ruffle-hem-gown': '#e5a5ba', 'ivory-cap-sleeve-skater-dress': '#c6dba9',
  'sky-stripe-corset-midi': '#a9ddf3', 'cocoa-ruffle-mini-dress': '#e7c6a6', 'plum-smocked-two-piece': '#d9b5c3', 'side-stripe-lounge-set': '#ccccd3', 'light-wash-wide-leg-jeans': '#b5ceea' };
const sizePicker = (p) => `<form data-add="${esc(p.slug)}"><fieldset><legend>Size</legend><div class="sizes">${p.sizes.map((s) => `<label><input type="radio" name="size" value="${esc(s)}" required><span>${esc(s)}</span></label>`).join('')}</div></fieldset>
<button class="btn">Add to bag</button></form>`;
const pic = (src, cls = '') => `<img${cls && ` class="${cls}"`} src="${esc(src)}" width="720" height="1080" alt=""`;

function story(all) {
  const list = SCENES.map((s) => ({ ...s, p: all.find((p) => p.slug === s.slug) })).filter((s) => s.p && cutout(s.p));
  if (!list.length) return '<h1 class="vh">PMP Fashion</h1>';
  return `<div class="story"><div class="stage">${list.map((s, i) => `<section class="scene" data-bg="${s.bg}" data-petal="${s.petal}" data-label="${esc(s.words.join(' '))}" style="--bg:${s.bg};--fg:${s.fg};--word:${s.word}">
<div class="big" aria-hidden="true"><span class="l"${s.size ? ` style="--f:${s.size[0]}"` : ''}>${s.words[0]}</span><span class="r"${s.size ? ` style="--f:${s.size[1]}"` : ''}>${s.words[1]}</span></div>
<div class="fig"><div class="move">${s.parts
    ? `${['skirt', 'straps', 'bodice'].map((x) => `<div class="part ${x}">${pic(`/cutouts/sky-${x}.webp`)} fetchpriority="high"></div>`).join('')}<span class="tagline a">Ruffled straps</span><span class="tagline b">Corset bodice</span><span class="tagline c">Gathered skirt</span>`
    : `${pic(cutout(s.p))}>`}</div></div>
${i === 0 ? '<div class="say"><h1>From Nairobi to wherever you’re dressing up.</h1><a class="btn" href="#shop">Shop the collection</a></div>' : ''}
<div class="say${i === 0 ? ' right first' : i % 2 ? ' right' : ''}"><h2>${esc(s.p.name)}</h2>${price(s.p.price)}<a class="btn" href="/product/${esc(s.slug)}">See this piece</a></div></section>`).join('')}<canvas id="petals" aria-hidden="true"></canvas></div></div>`;
}

const finder = (all) => (all.length < 3 ? '' : `<section class="finder" aria-labelledby="findh"><h2 id="findh">Find your dress</h2>
<div class="ring">${all.map((p) => { const c = cutout(p); return `<a href="/product/${esc(p.slug)}" class="${c ? 'has' : ''}" data-tone="${TONES[p.slug] || '#f6d3de'}" aria-label="${esc(p.name)}">${pic(p.image, 'pic')} loading="lazy">${c ? `${pic(c, 'cut')} loading="lazy">` : ''}</a>`; }).join('')}</div>
${all.map((p, i) => `<div class="pick" data-pane${i ? ' hidden' : ''}><h3>${esc(p.name)}</h3>${p.sizes.length ? `${price(p.price)}${sizePicker(p)}` : '<p>Sold out</p>'}</div>`).join('')}
<div class="turn"><button class="arrow" type="button" data-step="-1" aria-label="Previous piece">←</button><button class="arrow" type="button" data-step="1" aria-label="Next piece">→</button></div></section>`);

export function home({ list, all, category }) {
  const cats = Object.entries(CATEGORIES).filter(([k]) => all.some((p) => p.category === k));
  return `${category ? '' : story(all) + finder(all)}
<section class="shop" id="shop"><div class="shophead"><${category ? 'h1' : 'h2'}>${category ? esc(CATEGORIES[category]) : 'The collection'}</${category ? 'h1' : 'h2'}>
<nav aria-label="Categories"><a href="/#shop"${category ? '' : ' aria-current="page"'}>All</a>${cats.map(([k, v]) => `<a href="/?category=${k}#shop"${k === category ? ' aria-current="page"' : ''}>${v}</a>`).join('')}</nav></div>
<ul class="grid">${list.map(card).join('')}</ul></section>
<section class="world"><h2>We’ll send it to you, wherever that is.</h2><div class="dest"><label for="dest">Where should we deliver?</label><select id="dest" data-country>${countryOptions}</select><p data-dest aria-live="polite">Choose your country to see the delivery cost.</p></div></section>
<section class="ways"><h2>Three ways to get your order</h2><dl>
<div><dt>In Nairobi</dt><dd>We book an Uber Send or Bolt rider to your door. You pay the rider’s fare.</dd></div>
<div><dt>Pick up</dt><dd>Collect it free at ${esc(shop.address)}. Message us first so it’s ready.</dd></div>
<div><dt>Everywhere else</dt><dd>We ship by courier. The cost for your country shows before you pay.</dd></div></dl></section>
<section class="contact" id="contact"><h2>Contact me</h2><p>Ask about a size, a colour or your order.</p><div class="reach">
<a href="${HELLO}" target="_blank" rel="noopener">${waIcon}<span><b>WhatsApp</b>${shop.phoneDisplay}</span></a>
<a href="${INSTA}" target="_blank" rel="noopener">${igIcon}<span><b>Instagram</b>@${shop.instagram}</span></a></div></section>`;
}

export function productPage(p, more, base) {
  const ask = wa(`Hi PMP Fashion, I have a question about the ${p.name}: ${base}/product/${p.slug}`);
  return `<article class="product"><img src="${esc(p.image)}" width="720" height="1080" alt="${esc(p.name)}">
<div class="buy"><a class="crumb" href="/?category=${esc(p.category)}#shop">${esc(CATEGORIES[p.category] || 'Shop')}</a><h1>${esc(p.name)}</h1><p class="big">${price(p.price)}</p><p>${esc(p.description)}</p>
${p.sizes.length ? `${sizePicker(p)}` : '<p class="note">This piece is sold out. Message us to ask if it’s coming back.</p>'}
<a class="btn ghost" href="${esc(ask)}">Ask about sizing on WhatsApp</a>
<p class="note" data-dest></p></div></article>
<section class="shop"><div class="shophead"><h2>More from the shop</h2></div><ul class="grid four">${more.map(card).join('')}</ul></section>`;
}

const field = (n, label, attrs = '', opt) => `<div class="f" data-f="${n}"><label for="${n}">${label}${opt ? ' <em>(optional)</em>' : ''}</label><input id="${n}" name="${n}" ${attrs}${opt ? '' : ' required'}><p class="err" id="${n}-err"></p></div>`;

export const checkout = (online) => `<h1 class="ptitle">Checkout</h1><p class="empty" data-empty hidden>Your bag is empty. <a href="/#shop">Browse the collection</a></p>
<form class="checkout" data-checkout novalidate hidden><div class="steps">
<section><h2>Your details</h2>${field('name', 'Full name', 'autocomplete="name"')}${field('email', 'Email', 'type="email" autocomplete="email"')}${field('phone', 'Phone or WhatsApp, with country code', 'type="tel" autocomplete="tel" placeholder="+254…"')}</section>
<section><h2>Delivery</h2><div class="f" data-f="country"><label for="country">Country</label><select id="country" name="country" data-country autocomplete="country">${countryOptions}</select><p class="err" id="country-err"></p></div>
<fieldset class="opts" data-methods><legend>How would you like to get it?</legend>
<label><input type="radio" name="method" value="nairobi" checked><span><b>Nairobi rider</b> Uber Send or Bolt. You pay the rider’s fare.</span></label>
<label><input type="radio" name="method" value="kenya"><span><b>Elsewhere in Kenya</b> Sent to your town.</span></label>
<label><input type="radio" name="method" value="pickup"><span><b>Pick up free</b> ${esc(shop.address)}, Nairobi.</span></label></fieldset>
<div data-address>${field('line1', 'Address', 'autocomplete="address-line1"')}${field('line2', 'Apartment, estate or landmark', 'autocomplete="address-line2"', true)}
<div data-city>${field('city', 'Town or city', 'autocomplete="address-level2"')}</div><div class="two" data-intl>${field('region', 'State or region', 'autocomplete="address-level1"', true)}${field('postcode', 'Postcode', 'autocomplete="postal-code"', true)}</div></div>
<p class="note" data-duty hidden>Your country may charge import duty or tax on arrival. That isn’t included in the total.</p>
<div class="f"><label for="notes">Order notes <em>(optional)</em></label><textarea id="notes" name="notes" rows="3" maxlength="500"></textarea></div></section>
<section><h2>Payment</h2><fieldset class="opts"><legend class="vh">Payment method</legend>
${online ? '<label><input type="radio" name="payment" value="paystack" checked><span><b>Pay now</b> Card or M-Pesa, through Paystack.</span></label>' : ''}
<label><input type="radio" name="payment" value="whatsapp"${online ? '' : ' checked'}><span><b>Arrange on WhatsApp</b> Place the order, then send it to us to agree payment.</span></label></fieldset></section></div>
<aside class="sum"><h2>Order summary</h2><div data-lines></div><dl data-totals aria-live="polite"></dl><p class="err" data-error role="alert"></p><button class="btn">Place order</button></aside></form>
<noscript><p class="empty">Checkout needs JavaScript. You can also order on <a href="${wa('Hi PMP Fashion, I would like to order.')}">WhatsApp</a>.</p></noscript>`;

export function orderPage(o, { online, base, failed }) {
  const a = o.address;
  const where = o.method === 'pickup' ? `${shop.address}, ${shop.city}` : [a.line1, a.line2, a.city, a.region, a.postcode, byCode.get(o.country)?.name].filter(Boolean).join(', ');
  const ship = o.method === 'nairobi' ? 'Rider’s fare, paid by you' : o.shipping ? kes(o.shipping) : 'Free';
  const msg = [`Hi PMP Fashion, this is order ${o.number}.`, '', ...o.items.map((i) => `${i.qty} x ${i.name}, size ${i.size}: ${kes(i.price * i.qty)}`), '',
    `Delivery: ${methodLabel(o.method)} (${ship})`, `Total: ${kes(o.total)}${o.paid_at ? ' (paid online)' : ''}`, `Name: ${o.name}`, `To: ${where}`, '', `${base}/order/${o.token}`].join('\n');
  const dead = o.status === 'cancelled';
  return `<div class="done"><h1>${dead ? `Order ${o.number} was cancelled` : o.paid_at ? 'Paid. Thank you!' : 'Order placed'}</h1>
<p class="lead">${dead ? 'Message us if you didn’t expect this.' : o.paid_at ? `We have your payment for order ${o.number}. We’ll contact you about delivery.` : `Your order number is ${o.number}. ${o.payment_method === 'paystack' ? 'It isn’t paid for yet.' : 'Send it to us on WhatsApp so we can confirm your size and agree payment.'}`}</p>
${failed && !o.paid_at ? '<p class="err" role="alert">The payment didn’t go through. Try again, or arrange it with us on WhatsApp.</p>' : ''}
<div class="acts">${online && !o.paid_at && !dead ? `<button class="btn" type="button" data-pay="${o.token}">Pay ${kes(o.total)} now</button>` : ''}<a class="btn${online && !o.paid_at && !dead ? ' ghost' : ''}" href="${esc(wa(msg))}">${o.paid_at || dead ? 'Message us about this order' : 'Send order on WhatsApp'}</a></div><p class="err" data-error role="alert"></p>
<h2>What you ordered</h2><ul class="lines">${o.items.map((i) => `<li><img src="${esc(i.image)}" alt="" width="64" height="96"><div><b>${esc(i.name)}</b><span>Size ${esc(i.size)}, quantity ${i.qty}</span></div><span>${kes(i.price * i.qty)}</span></li>`).join('')}</ul>
<dl class="tot"><div><dt>Delivery</dt><dd>${ship}</dd></div><div class="t"><dt>Total</dt><dd>${kes(o.total)}</dd></div></dl>
<h2>${o.method === 'pickup' ? 'Pick up from' : 'Delivering to'}</h2><p>${esc(where)}</p><p class="note">Keep this page’s link. It’s the way back to your order.</p></div>`;
}

export const delivery = (zones) => `<div class="text"><h1>Delivery</h1><h2>Nairobi</h2><p>We book an Uber Send or Bolt rider once your order is confirmed. You pay the rider’s fare, which depends on where you are.</p>
<h2>Pickup</h2><p>Collect for free at ${esc(shop.address)}, ${esc(shop.city)}. Please message or call ${shop.phoneDisplay} first.</p>
<h2>The rest of Kenya, and worldwide</h2><table><thead><tr><th>Delivering to</th><th>First item</th><th>Each extra item</th></tr></thead><tbody>${zones.map((z) => `<tr><td>${esc(z.name)}</td><td>${price(z.first_item)}</td><td>${z.extra_item ? price(z.extra_item) : 'Free'}</td></tr>`).join('')}</tbody></table>
<p>Your country may charge import duty or tax when the parcel arrives. That’s set by your customs office and isn’t included in our prices.</p></div>`;

export const message = (h, p) => `<div class="text"><h1>${esc(h)}</h1><p>${esc(p)}</p><p><a class="btn" href="/#shop">Back to the shop</a></p></div>`;
