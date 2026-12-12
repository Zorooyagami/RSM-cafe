{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ORDER = ['Beverages', 'Snacks', 'Eats'];
const API = '/api/menu';

let items = [], info = {}, filter = 'All', editId = null, delId = null, loaded = false;
let key = '';
try { key = sessionStorage.getItem('rm-admin') || ''; } catch (e) {}

const money = p => (p === '' || p == null || isNaN(p)) ? '—' : '₹' + Number(p).toLocaleString('en-IN');
const cats = () => [...new Set(items.map(i => i.cat || 'Other'))].sort((a, b) => {
  const x = ORDER.indexOf(a), y = ORDER.indexOf(b);
  return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || a.localeCompare(b);
});
const byCat = c => items.filter(i => (i.cat || 'Other') === c).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
const icons = i =>
  (i.chef ? '<span class="ic" title="Chef\'s recommended"><svg class="i"><use href="#crown"/></svg></span>' : '') +
  (i.slow ? '<span class="ic" title="Takes a little time"><svg class="i"><use href="#clock"/></svg></span>' : '');

function toast(t) {
  const e = $('toast'); e.textContent = t; e.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2200);
}

/* ---------- public menu ---------- */
function renderMenu() {
  const cs = cats();
  $('tabs').innerHTML = cs.length > 1
    ? ['All', ...cs].map(c => `<button type="button" data-c="${esc(c)}" aria-pressed="${c === filter}">${esc(c)}</button>`).join('')
    : '';
  if (!items.length) {
    $('menu').innerHTML = `<p class="empty">${loaded ? 'The menu is empty right now. Add items from the admin page!' : 'Opening the menu…'}</p>`;
    return;
  }
  const show = filter === 'All' || !cs.includes(filter) ? cs : [filter];
  $('menu').innerHTML = show.map(c => `<section class="cat"><h2>${esc(c)}</h2><ul class="items">${
    byCat(c).map(i => `<li class="it${i.avail === false ? ' out' : ''}"><span class="nm">${esc(i.name)} ${icons(i)}</span><span class="pr">${money(i.price)}</span>${
      (i.desc || i.avail === false) ? `<span class="ds">${esc(i.desc || '')}</span>` : ''}</li>`).join('')
  }</ul></section>`).join('');
}
function renderInfo() {
  $('cafeName').textContent = info.name || 'R&M Café';
  $('cafeTag').textContent = info.tag || 'Yummy drinks & snacks, made with love';
  const open = info.open !== false;
  $('cafeStatus').textContent = open ? "We're open!" : 'Closed right now, come back soon';
  $('cafeStatus').classList.toggle('open', open);
  document.title = info.name || 'R&M Café';
  if (document.activeElement && document.activeElement.closest('#infoForm')) return;
  $('iName').value = info.name || 'R&M Café';
  $('iTag').value = info.tag || '';
  $('iOpen').checked = info.open !== false;
}

/* ---------- admin ---------- */
function renderAdmin() {
  $('catList').innerHTML = [...new Set([...ORDER, ...cats()])].map(c => `<option value="${esc(c)}">`).join('');
  if (!items.length) {
    $('adminList').innerHTML = `<p class="empty">${loaded ? 'No items yet. Add the first one above!' : 'Loading…'}</p>`;
    return;
  }
  $('adminList').innerHTML = cats().map(c => `<h3>${esc(c)}</h3>` + byCat(c).map(i =>
    `<div class="arow${i.avail === false ? ' out' : ''}"><div><div class="n">${esc(i.name)} ${icons(i)}</div><div class="m">${money(i.price)}${i.avail === false ? ' · sold out' : ''}${i.desc ? ' · ' + esc(i.desc) : ''}</div></div>
     <div class="acts"><button type="button" data-a="edit" data-id="${esc(i.id)}">Edit</button><button type="button" data-a="avail" data-id="${esc(i.id)}">${i.avail === false ? 'Back in' : 'Sold out'}</button><button type="button" data-a="del" data-id="${esc(i.id)}" aria-label="Remove ${esc(i.name)}">✕</button></div></div>`
  ).join('')).join('');
}
const renderAll = () => { renderMenu(); renderAdmin(); renderInfo(); };

function showAdmin() {
  const ok = !!key;
  $('loginCard').hidden = ok;
  $('adminBody').hidden = !ok;
}

/* ---------- talking to the server ---------- */
async function load() {
  try {
    const r = await fetch(API, { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    items = Array.isArray(d.items) ? d.items : [];
    info = d.info || {};
    loaded = true;
    renderAll();
  } catch (e) {
    if (!loaded) {
      loaded = true;
      $('menu').innerHTML = '<p class="empty">Couldn\'t load the menu. Try refreshing!</p>';
      $('adminList').innerHTML = '<p class="empty">Couldn\'t load the menu.</p>';
    }
  }
}

// Saves the whole menu. Returns true if it worked.
async function saveAll(nextItems, nextInfo, okMsg) {
  try {
    const r = await fetch(API, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-admin-key': key },
      body: JSON.stringify({ items: nextItems, info: nextInfo })
    });
    if (r.status === 401) { logout(); toast('Wrong password, log in again'); return false; }
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    items = d.items; info = d.info;
    renderAll();
    if (okMsg) toast(okMsg);
    return true;
  } catch (e) {
    toast("Couldn't save, try again");
    return false;
  }
}

/* ---------- routing: #admin shows the admin page ---------- */
function route() {
  document.body.classList.toggle('admin', location.hash === '#admin');
  showAdmin();
  window.scrollTo(0, 0);
}
addEventListener('hashchange', route);
$('viewMenu').onclick = () => { location.hash = 'menu'; };

$('tabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  filter = b.dataset.c; renderMenu();
});

/* login */
$('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const pw = $('pw').value;
  if (!pw) return;
  $('loginMsg').textContent = 'Checking…';
  try {
    const r = await fetch(API + '?check=1', { method: 'POST', headers: { 'x-admin-key': pw } });
    if (!r.ok) { $('loginMsg').textContent = 'That password is not right'; return; }
    key = pw;
    try { sessionStorage.setItem('rm-admin', pw); } catch (e) {}
    $('pw').value = ''; $('loginMsg').textContent = '';
    showAdmin();
  } catch (e) { $('loginMsg').textContent = 'Could not reach the server'; }
});
function logout() {
  key = '';
  try { sessionStorage.removeItem('rm-admin'); } catch (e) {}
  showAdmin();
}
$('logout').onclick = logout;

/* add / edit form */
function resetForm() {
  editId = null; $('itemForm').reset(); $('fAvail').checked = true;
  $('formTitle').textContent = 'Add a new item'; $('saveBtn').textContent = 'Add to menu';
  $('cancelEdit').hidden = true; $('formMsg').textContent = '';
}
$('cancelEdit').onclick = resetForm;

$('itemForm').addEventListener('submit', async e => {
  e.preventDefault();
  const name = $('fName').value.trim();
  if (!name) { $('formMsg').textContent = 'Give it a name first'; return; }
  const pv = $('fPrice').value;
  const old = editId ? items.find(i => i.id === editId) : null;
  const item = {
    id: editId || 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name,
    cat: $('fCat').value.trim() || 'Other',
    price: pv === '' ? null : Number(pv),
    desc: $('fDesc').value.trim(),
    chef: $('fChef').checked,
    slow: $('fSlow').checked,
    avail: $('fAvail').checked,
    order: old ? old.order : Date.now()
  };
  const next = old ? items.map(i => i.id === old.id ? item : i) : [...items, item];
  if (await saveAll(next, info, old ? 'Updated!' : 'Added to the menu!')) resetForm();
});

$('adminList').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const it = items.find(i => i.id === b.dataset.id); if (!it) return;
  if (b.dataset.a === 'edit') {
    editId = it.id;
    $('fName').value = it.name; $('fPrice').value = it.price ?? ''; $('fCat').value = it.cat || '';
    $('fDesc').value = it.desc || ''; $('fChef').checked = !!it.chef; $('fSlow').checked = !!it.slow;
    $('fAvail').checked = it.avail !== false;
    $('formTitle').textContent = 'Editing: ' + it.name; $('saveBtn').textContent = 'Save changes';
    $('cancelEdit').hidden = false;
    $('itemForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('fName').focus({ preventScroll: true });
  } else if (b.dataset.a === 'avail') {
    const back = it.avail === false;
    await saveAll(items.map(i => i.id === it.id ? { ...i, avail: back } : i), info, back ? 'Back on the menu' : 'Marked sold out');
  } else if (b.dataset.a === 'del') {
    delId = it.id; $('delText').textContent = `Remove "${it.name}" from the menu?`; $('delDlg').showModal();
  }
});
$('delNo').onclick = () => $('delDlg').close();
$('delYes').onclick = async () => {
  $('delDlg').close();
  if (!delId) return;
  const id = delId; delId = null;
  if (await saveAll(items.filter(i => i.id !== id), info, 'Removed') && editId === id) resetForm();
};

$('infoForm').addEventListener('submit', async e => {
  e.preventDefault();
  await saveAll(items, { name: $('iName').value.trim() || 'R&M Café', tag: $('iTag').value.trim(), open: $('iOpen').checked }, 'Details saved!');
});

route();
renderAll();
load();
// keep the public menu fresh (prices, sold out) every 30 seconds
setInterval(() => { if (!document.body.classList.contains('admin') && !document.hidden) load(); }, 30000);
}
