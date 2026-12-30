const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const kes = (n) => `KSh ${n.toLocaleString('en-KE')}`, main = $('#main');
let D, timer;
const toast = (m) => { $('#toast').textContent = m; clearTimeout(timer); timer = setTimeout(() => { $('#toast').textContent = ''; }, 4000); };
async function api(method, url, body) {
  const file = body instanceof Blob;
  const r = await fetch(`/api/admin/${url}`, { method, headers: body ? { 'content-type': file ? 'application/octet-stream' : 'application/json' } : {}, body: file ? body : body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({ error: 'The shop didn’t respond. Try again.' }));
  if (r.status === 401 && url !== 'login') { login(); throw new Error(j.error); }
  if (!r.ok) throw new Error(j.error);
  return j;
}
const run = async (fn) => { try { await fn(); } catch (e) { toast(e.message); } };
async function load() { D = await api('GET', 'data'); draw(); }

function login() {
  $('#tabs').hidden = $('#out').hidden = true;
  main.innerHTML = '<form class="login"><h1>Shop admin</h1><div class="f"><label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password" required></div><p class="err" role="alert"></p><button class="btn">Sign in</button></form>';
  $('form').onsubmit = async (e) => { e.preventDefault(); try { await api('POST', 'login', { password: $('#pw').value }); await load(); } catch (x) { $('.err').textContent = x.message; } };
}
function draw() {
  $('#tabs').hidden = $('#out').hidden = false;
  const tab = ['products', 'delivery'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'orders';
  $$('#tabs a').forEach((a) => (a.hash === `#${tab}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  main.innerHTML = `${D.live ? '' : `<div class="setup"><p><b>Your shop is in preview.</b> The prices, sizes and delivery rates are samples. Correct them, then confirm. The preview notice comes off the site${D.paystackKey ? ' and online payment turns on' : ''}.</p><button class="btn" id="golive">My prices and rates are right</button></div>`}${{ orders: ordersView, products: productsView, delivery: deliveryView }[tab]()}`;
}
const address = (o) => [o.name, o.address.line1, o.address.line2, [o.address.city, o.address.region, o.address.postcode].filter(Boolean).join(', '), D.countries[o.country]].filter(Boolean).join('\n');
const ordersView = () => `<h1>Orders</h1>${D.orders.length ? D.orders.map((o) => `<details class="ord" data-id="${o.id}"><summary><b>${o.number}</b><span>${esc(o.name)}</span><span>${esc(D.countries[o.country])}</span><span>${kes(o.total)}</span><span class="tag ${o.paid_at ? '' : 'no'}">${o.paid_at ? 'Paid' : 'Not paid'}</span><span class="tag ${o.status}">${o.status}</span></summary>
<div class="inner"><div><h2>Items</h2>${o.items.map((i) => `<p>${i.qty} × ${esc(i.name)}, size ${esc(i.size)} (${kes(i.price * i.qty)})</p>`).join('')}<p>Delivery: ${o.method === 'nairobi' ? 'customer pays rider' : kes(o.shipping)}</p>${o.notes ? `<h2>Customer’s note</h2><p>${esc(o.notes)}</p>` : ''}<p class="note">Ordered ${new Date(o.created_at).toLocaleString()}</p></div>
<div><h2>${esc(o.methodLabel)}</h2><address>${esc(address(o))}</address><p><a href="https://wa.me/${esc(o.phone.replace(/\D/g, '').replace(/^0(?=[17]\d{8}$)/, '254'))}">${esc(o.phone)}</a><br><a href="mailto:${esc(o.email)}">${esc(o.email)}</a></p>
<div class="f acts"><label>Status <select data-status>${D.statuses.map((s) => `<option${s === o.status ? ' selected' : ''}>${s}</option>`).join('')}</select></label><button class="btn ghost" data-paid="${o.paid_at ? 0 : 1}">${o.paid_at ? 'Mark as not paid' : 'Mark as paid'}</button></div></div></div></details>`).join('') : '<p>No orders yet. They’ll appear here as soon as someone checks out.</p>'}`;
const form = (p) => `<form class="inner" data-id="${p.id || ''}"><div><div class="f"><label>Name<input name="name" value="${esc(p.name)}" required maxlength="100"></label></div>
<div class="f"><label>Description<textarea name="description" rows="4" maxlength="1000">${esc(p.description)}</textarea></label></div>
<div class="f ph"><img src="${esc(p.image || '/favicon.svg')}" alt=""><label>${p.id ? 'Replace photo' : 'Photo'}<input type="file" accept="image/jpeg,image/png,image/webp"></label><input type="hidden" name="image" value="${esc(p.image)}"></div></div>
<div><div class="f"><label>Price in KSh<input name="price" type="number" min="1" step="1" value="${p.price || ''}" required></label></div>
<div class="f"><label>Category<select name="category">${Object.entries(D.categories).map(([k, v]) => `<option value="${k}"${k === p.category ? ' selected' : ''}>${v}</option>`).join('')}</select></label></div>
<fieldset class="f"><legend>Sizes in stock</legend><div class="checks">${D.sizes.map((s) => `<label><input type="checkbox" name="sizes" value="${s}"${p.sizes.includes(s) ? ' checked' : ''}>${s}</label>`).join('')}</div><p class="note">With no sizes ticked, it shows as sold out.</p></fieldset>
<div class="checks"><label><input type="checkbox" name="visible"${p.visible ? ' checked' : ''}>Show in the shop</label></div><div class="acts"><button class="btn">${p.id ? 'Save changes' : 'Add product'}</button></div></div></form>`;
const productsView = () => `<h1>Products</h1><details class="prod"><summary><span></span><b>Add a product</b></summary>${form({ name: '', description: '', image: '', sizes: [], visible: true })}</details>
${D.products.map((p) => `<details class="prod"><summary><img src="${esc(p.image)}" alt=""><b>${esc(p.name)}</b><span>${esc(D.categories[p.category])}</span><span>${kes(p.price)}</span><span>${!p.visible ? 'Hidden' : p.sizes.length ? p.sizes.join(' ') : 'Sold out'}</span></summary>${form(p)}</details>`).join('')}`;
const deliveryView = () => `<h1>Delivery rates</h1><p>In KSh. Nairobi riders and pickup aren’t charged at checkout.</p><form id="zones"><table><thead><tr><th>Delivering to</th><th>First item</th><th>Each extra item</th></tr></thead><tbody>${D.zones.map((z) => `<tr data-z="${z.id}"><td>${esc(z.name)}</td><td><input type="number" min="0" step="1" required value="${z.first_item}" aria-label="First item, ${esc(z.name)}"></td><td><input type="number" min="0" step="1" required value="${z.extra_item}" aria-label="Extra item, ${esc(z.name)}"></td></tr>`).join('')}</tbody></table><button class="btn">Save rates</button></form>`;

main.addEventListener('click', (e) => {
  const paid = e.target.closest('[data-paid]');
  if (paid) run(async () => { const o = paid.closest('.ord').dataset.id; await api('PUT', `orders/${o}`, { paid: paid.dataset.paid === '1' }); await load(); $(`.ord[data-id="${o}"]`).open = true; toast('Payment updated'); });
  if (e.target.id === 'golive') run(async () => { await api('POST', 'live', { live: true }); await load(); toast('Your shop is live'); });
});
main.addEventListener('change', (e) => {
  if (e.target.matches('[data-status]')) run(async () => { const o = e.target.closest('.ord').dataset.id; await api('PUT', `orders/${o}`, { status: e.target.value }); await load(); $(`.ord[data-id="${o}"]`).open = true; toast('Status updated'); });
  if (e.target.type === 'file' && e.target.files[0]) run(async () => { const f = e.target.closest('form'); const { image } = await api('POST', 'upload', e.target.files[0]); f.elements.image.value = image; $('.ph img', f).src = image; toast('Photo uploaded. Save to keep it.'); });
});
main.addEventListener('submit', (e) => {
  if (e.target.matches('.login')) return;
  e.preventDefault();
  run(async () => {
    if (e.target.id === 'zones') await api('POST', 'zones', { zones: $$('[data-z]').map((r) => { const [a, b] = $$('input', r); return { id: r.dataset.z, first_item: Number(a.value), extra_item: Number(b.value) }; }) });
    else {
      const f = new FormData(e.target), id = e.target.dataset.id;
      await api(id ? 'PUT' : 'POST', id ? `products/${id}` : 'products', { name: f.get('name'), description: f.get('description'), image: f.get('image'), price: Number(f.get('price')), category: f.get('category'), sizes: f.getAll('sizes'), visible: f.has('visible') });
    }
    await load(); toast('Saved');
  });
});
$('#out').onclick = () => run(async () => { await api('POST', 'logout', {}); login(); });
addEventListener('hashchange', () => D && draw());
load().catch(() => {});
