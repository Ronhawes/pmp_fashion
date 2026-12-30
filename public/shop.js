const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked: bag lasts for this page only */ } } };
const kes = (n) => `KSh ${n.toLocaleString('en-KE')}`;
let bag = store.get('pmp-bag', []);
if (!Array.isArray(bag)) bag = [];
let country = store.get('pmp-country', null), C;

async function post(url, body) {
  let r, j;
  try { r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); j = await r.json(); }
  catch { throw new Error('We couldn’t reach the shop. Check your connection and try again.'); }
  if (!r.ok) throw Object.assign(new Error(j.error), j);
  return j;
}

/* money: shown in the shopper's currency, always charged in KES */
function currency() { const c = C.countries[country]?.[2]; return C.rates[c] ? c : 'KES'; }
function approx(n) {
  const c = currency();
  if (c === 'KES') return null;
  const v = n * C.rates[c];
  return new Intl.NumberFormat('en', { style: 'currency', currency: c, maximumFractionDigits: v >= 100 ? 0 : 2 }).format(v);
}
const money = (n) => approx(n) || kes(n);
function deliveryNote() {
  const [name, zone] = C.countries[country], [first, extra] = C.zones[zone];
  if (country === 'KE') return `Nairobi goes by Uber Send or Bolt, and you pay the rider. Elsewhere in Kenya, delivery is ${kes(first)}.`;
  return `Courier delivery to ${name} is ${money(first)}${extra ? `, plus ${money(extra)} for each extra item` : ''}.`;
}
function paint() {
  $$('[data-country]').forEach((s) => { s.value = country; });
  $$('[data-kes]').forEach((e) => { const n = Number(e.dataset.kes); e.textContent = money(n); e.title = kes(n); });
  $$('[data-dest]').forEach((e) => { e.textContent = deliveryNote(); });
  drawBag(); syncCheckout();
}

/* bag */
const live = () => bag.filter((l) => C.products[l.slug]?.sizes.includes(l.size) && l.qty > 0);
function saveBag() { store.set('pmp-bag', bag); drawBag(); syncCheckout(); }
function drawBag() {
  const lines = live(), box = $('[data-bag]'), n = lines.reduce((a, l) => a + l.qty, 0);
  $$('[data-count]').forEach((e) => { e.textContent = n; });
  if (!box) return;
  if (!lines.length) { box.innerHTML = '<p class="empty">Nothing in here yet. Pick a piece you like and choose your size.</p>'; return; }
  const sub = lines.reduce((a, l) => a + l.qty * C.products[l.slug].price, 0);
  box.innerHTML = `<ul class="lines">${lines.map((l) => { const p = C.products[l.slug], i = bag.indexOf(l); return `<li><img src="${esc(p.image)}" alt="" width="64" height="96"><div><b>${esc(p.name)}</b><span>Size ${esc(l.size)}</span>
<div class="qty"><button type="button" data-q="${i},-1" aria-label="One fewer ${esc(p.name)}">−</button><output>${l.qty}</output><button type="button" data-q="${i},1" aria-label="One more ${esc(p.name)}">+</button><button type="button" class="lnk" data-q="${i},0">Remove</button></div></div><span>${money(p.price * l.qty)}</span></li>`; }).join('')}</ul>
<div class="bagfoot"><div class="t"><span>Subtotal</span><span>${money(sub)}</span></div><p class="note">Delivery is worked out at checkout.</p><a class="btn" href="/checkout">Go to checkout</a></div>`;
}
document.addEventListener('click', async (e) => {
  const q = e.target.closest('[data-q]');
  if (q) {
    const [i, d] = q.dataset.q.split(',').map(Number), sel = q.dataset.q;
    bag[i].qty = d === 0 ? 0 : Math.min(20, bag[i].qty + d);
    if (bag[i].qty < 1) bag.splice(i, 1);
    saveBag(); ($(`[data-q="${sel}"]`) || $('[data-close-bag]'))?.focus();
  }
  if (e.target.closest('[data-open-bag]')) $('.bag').showModal();
  if (e.target.closest('[data-close-bag]') || e.target.matches('dialog.bag')) $('.bag').close();
  const pay = e.target.closest('[data-pay]');
  if (pay) {
    pay.disabled = true;
    try { location.href = (await post(`/api/orders/${pay.dataset.pay}/pay`, {})).url; } catch (x) { $('[data-error]').textContent = x.message; pay.disabled = false; }
  }
});
document.addEventListener('change', (e) => {
  if (e.target.matches('[data-country]')) { country = e.target.value; store.set('pmp-country', country); if (C) paint(); }
  else if (e.target.matches('[name=method]')) syncCheckout();
});
document.addEventListener('submit', (e) => {
  if (!e.target.matches('[data-add]')) return;
  e.preventDefault();
  const slug = e.target.dataset.add, size = new FormData(e.target).get('size'), l = bag.find((x) => x.slug === slug && x.size === size);
  if (l) l.qty = Math.min(20, l.qty + 1); else bag.push({ slug, size, qty: 1 });
  if (!C) return store.set('pmp-bag', bag);
  saveBag(); $('.bag').showModal();
});

/* checkout */
const form = $('[data-checkout]');
let total = null, turn = 0;
async function syncCheckout() {
  if (!form || !C) return;
  const lines = live(), ke = country === 'KE';
  form.hidden = !lines.length; $('[data-empty]').hidden = !!lines.length;
  if (!lines.length) return;
  const method = ke ? form.elements.method.value : 'courier';
  $('[data-methods]').hidden = !ke; $('[data-address]').hidden = method === 'pickup';
  $('[data-city]').hidden = method === 'nairobi'; $('[data-intl]').hidden = ke; $('[data-duty]').hidden = ke;
  $('[data-lines]').innerHTML = `<ul class="lines">${lines.map((l) => { const p = C.products[l.slug]; return `<li><img src="${esc(p.image)}" alt="" width="64" height="96"><div><b>${esc(p.name)}</b><span>Size ${esc(l.size)}, quantity ${l.qty}</span></div><span>${kes(p.price * l.qty)}</span></li>`; }).join('')}</ul>`;
  const mine = ++turn; total = null;
  try {
    const q = await post('/api/quote', { items: lines, country, method });
    if (mine !== turn) return;
    total = q.total; $('[data-error]').textContent = '';
    const a = approx(q.total);
    $('[data-totals]').innerHTML = `<div><dt>Items</dt><dd>${kes(q.subtotal)}</dd></div><div><dt>Delivery</dt><dd>${method === 'nairobi' ? 'You pay the rider' : q.shipping ? kes(q.shipping) : 'Free'}</dd></div><div class="t"><dt>Total</dt><dd>${kes(q.total)}</dd></div>${a ? `<div class="approx"><dt>About</dt><dd>${a}</dd></div>` : ''}`;
  } catch (x) { if (mine === turn) $('[data-error]').textContent = x.message; }
}
function fieldError(name, msg) {
  const f = $(`[data-f="${name}"]`), i = f && $('input,select', f);
  if (!i) return false;
  f.classList.add('bad'); i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', `${name}-err`); $('.err', f).textContent = msg; i.focus();
  return true;
}
form?.addEventListener('input', (e) => { const f = e.target.closest('.bad'); if (f) { f.classList.remove('bad'); e.target.removeAttribute('aria-invalid'); $('.err', f).textContent = ''; } });
form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('.sum .btn', form), d = Object.fromEntries(new FormData(form));
  if (country !== 'KE') d.method = 'courier';
  $('[data-error]').textContent = ''; btn.disabled = true; btn.textContent = 'Placing order…';
  try {
    if (total === null) await syncCheckout();
    const o = await post('/api/orders', { ...d, country, items: live(), expectedTotal: total });
    bag = []; store.set('pmp-bag', bag);
    if (d.payment === 'paystack') { try { location.href = (await post(`/api/orders/${o.token}/pay`, {})).url; return; } catch { location.href = `${o.url}?unpaid`; return; } }
    location.href = o.url;
  } catch (x) {
    if (!(x.field && fieldError(x.field, x.message))) {
      if (x.field === 'total') { await loadConfig(); await syncCheckout(); }
      $('[data-error]').textContent = x.message;
    }
    btn.disabled = false; btn.textContent = 'Place order';
  }
});

async function loadConfig() { C = await (await fetch('/api/config')).json(); }
(async () => {
  try { await loadConfig(); } catch { return; }
  if (!C.countries[country]) { const r = (navigator.language || '').split('-')[1]; country = C.countries[r] && r !== 'US' ? r : 'KE'; }
  paint();
})();
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
