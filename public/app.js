// Winforth CRM — single-page app (vanilla JS, no build step)
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const view = $('#view');
// Premium stock photography (Unsplash licence, free for commercial use)
const STOCK = (n) => `/img/stock/${n}.jpg`;
const PAGE_PHOTO = { contacts: 'marina1', pipeline: 'sky3', properties: 'palm1', tasks: 'off3' };
const SVC_PHOTO = { Mortgage: 'off3', 'Co-Investment': 'sky5', 'Turnkey / Interior': 'int1', Commercial: 'off4',
  Rental: 'int2', 'Property Management': 'int4', Escrow: 'sky7', Sale: 'sky1', 'Off-plan': 'sky3' };
const dealPhoto = (d) => d.property_image || STOCK(SVC_PHOTO[d.service] || 'sky1');
function dressHead(section, id) {
  const ph = view.querySelector('.page-head'); if (!ph) return;
  const src = ph.dataset.photo || (!id && PAGE_PHOTO[section] ? STOCK(PAGE_PHOTO[section]) : '');
  if (!src) return;
  ph.classList.add('photo'); ph.style.setProperty('--ph', `url('${src}')`);
}
let META = null;
let ME = null;          // demo identity (switch via the profile menu) — not real auth
const PHOTO = {};

// ============================================================ helpers
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const api = async (path, opts = {}) => {
  const r = await fetch('/api' + path, { headers: { 'content-type': 'application/json', 'x-user-id': ME?.id ?? '' }, ...opts, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
};
const short = (n) => {
  n = Number(n) || 0;
  if (n >= 1e9) return (n / 1e9).toFixed(2).replace(/\.?0+$/, '') + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M';
  if (n >= 1e3) return Math.round(n / 1e3) + 'K';
  return String(Math.round(n));
};
const aed = (n) => 'AED ' + short(n);
const toDate = (s) => (s ? new Date(s.includes('T') ? s : s.replace(' ', 'T') + (s.length > 10 ? 'Z' : '')) : null);
const fmt = (s, withTime = true) => {
  const d = toDate(s); if (!d || isNaN(d)) return '—';
  return d.toLocaleString('en-GB', { timeZone: 'Asia/Dubai', day: 'numeric', month: 'short', ...(withTime && s.length > 10 ? { hour: '2-digit', minute: '2-digit' } : {}) });
};
const rel = (s) => {
  const d = toDate(s); if (!d) return '—';
  const m = Math.round((Date.now() - d) / 60000), a = Math.abs(m);
  const u = a < 60 ? [a, 'min'] : a < 1440 ? [Math.round(a / 60), 'hr'] : [Math.round(a / 1440), 'day'];
  const txt = `${u[0]} ${u[1]}${u[0] === 1 ? '' : 's'}`;
  return a < 1 ? 'just now' : m >= 0 ? `${txt} ago` : `in ${txt}`;
};
const lateBy = (s) => rel(s).replace(' ago', ' late');
const isOverdue = (t) => !t.done && t.due_at && toDate(t.due_at) < new Date();
const STAGES = () => META.stages.map((s) => s.key);

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M16 3.5a4 4 0 0 1 0 8M22 21v-1a6 6 0 0 0-4-5.6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7v1"/>',
  userplus: '<circle cx="10" cy="8" r="4"/><path d="M3 21v-1a7 7 0 0 1 11-5.7M19 14v6M16 17h6"/>',
  kanban: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 7v7M12 7v4M16 7v9"/>',
  building: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20M8 7h4M8 11h4M8 15h4"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  checksq: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="m8 12 3 3 5-6"/>',
  team: '<path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M21 21v-2a4 4 0 0 0-3-3.9"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bed: '<path d="M2 19V6M2 15h20v4M22 15v-3a3 3 0 0 0-3-3h-8v6"/><circle cx="6.5" cy="11.5" r="2"/>',
  bath: '<path d="M4 12h16v2a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6zM6 12V6a2 2 0 0 1 4 0M7 20l-1 2M17 20l1 2"/>',
  area: '<path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M3 16v3a2 2 0 0 0 2 2h3"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  msg: '<path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 7 9 6 9-6"/>',
  arrow: '<path d="M7 17 17 7M8 7h9v9"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="4"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8M14 7h7v7"/>',
  coins: '<circle cx="12" cy="12" r="9"/><path d="M14.8 9.2A2.8 2.8 0 0 0 12 7.8c-1.6 0-2.7.8-2.7 2s1 1.7 2.7 2 2.7.8 2.7 2-1.1 2-2.7 2a2.8 2.8 0 0 1-2.8-1.4M12 6v1.8M12 16.2V18"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  play: '<path d="M7 4.5v15l12.5-7.5z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2.5"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5"/>',
  send: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
};
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24">${ICONS[n] || ''}</svg>`;

const PASTELS = ['#e2eed9', '#d4ebf1', '#ebe7fb', '#f3ecdf', '#fde6e3', '#e0f2e7', '#e9eeec'];
const initials = (n = '') => n.split(/\s+/).filter((w) => /\w/.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const hue = (n = '') => PASTELS[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % PASTELS.length];
const avatar = (name, size = '', photo = PHOTO[name]) => photo
  ? `<img class="avatar ${size}" src="${esc(photo)}" alt="" title="${esc(name)}" loading="lazy">`
  : `<span class="avatar ${size}" style="background:${hue(name)}" title="${esc(name)}">${esc(initials(name) || '?')}</span>`;
const firstName = (n = '') => n.split(' ')[0];
const TONE = {
  Hot: 'red', Warm: 'amber', Cold: 'blue',
  New: 'lilac', Contacted: 'blue', Qualified: 'green', Nurturing: 'sand', Client: 'dark', Lost: '',
  Inquiry: 'lilac', Viewing: 'blue', Offer: 'sand', Agreement: 'green', Transfer: 'green', Won: 'dark',
  High: 'red', Medium: 'amber', Low: 'green',
  Available: 'green', Reserved: 'amber', Sold: '', Rented: '', Sale: 'dark', Rent: 'blue', Offplan: 'lilac',
};
const tag = (v, tone = TONE[v] ?? '', dot = false) => (v ? `<span class="tag ${tone}">${dot ? '<span class="d"></span>' : ''}${esc(v)}</span>` : '');
const LANE = { Inquiry: '#8b74e8', Qualified: '#63a9bd', Viewing: '#86b06e', Offer: '#bf9a5f', Agreement: '#1d5a43', Transfer: '#0f3b2b', Won: '#2c8a58', Lost: '#d64a3c' };
const PRIORITY = { High: 'Urgent', Medium: 'High', Low: 'Normal' };
const ACT_ICON = { Call: 'phone', WhatsApp: 'msg', Email: 'mail', Viewing: 'eye', Meeting: 'users', Note: 'note' };
const opts = (list, sel, blank = '—') => (blank !== false ? `<option value="">${blank}</option>` : '') + list.map((o) => {
  const [v, l] = typeof o === 'object' ? [o.id ?? o.key, o.name ?? o.title ?? o.key] : [o, o];
  return `<option value="${esc(v)}" ${String(v) === String(sel ?? '') ? 'selected' : ''}>${esc(l)}</option>`;
}).join('');
const photo = (p, cls = 'ph') => p.image_url ? `class="${cls}" style="background-image:url('${esc(p.image_url)}')"` : `class="${cls} ph-empty"`;
const qs = () => new URLSearchParams(location.hash.split('?')[1] || '');

let toastT;
const toast = (msg) => { const t = $('#toast'); t.innerHTML = icon('check', 'sm') + esc(msg); t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400); };

// ============================================================ overlays
const scrim = $('#scrim');
function closeAll() {
  $('#drawer').classList.remove('open'); $('#palette').classList.remove('open'); $('#notif').classList.remove('open'); scrim.classList.remove('open');
}
scrim.onclick = closeAll;
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeAll();
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); }
});

function drawer(title, body, foot) {
  const d = $('#drawer');
  d.innerHTML = `<div class="drawer-head"><h2>${title}</h2><button class="icon-btn" data-close>${icon('x')}</button></div>
    <div class="drawer-body">${body}</div>${foot ? `<div class="drawer-foot">${foot}</div>` : ''}`;
  scrim.classList.add('open'); d.classList.add('open');
  $('[data-close]', d).onclick = closeAll;
  setTimeout(() => $('input:not([type=checkbox]), textarea', d)?.focus(), 250);
  return d;
}

// ---------- forms ----------
const S = (t) => ['__section', t];
const FIELDS = {
  contacts: () => [
    S('Contact'), ['name', 'Full name', 'text', { required: true, full: true }], ['phone', 'Phone / WhatsApp'], ['email', 'Email', 'email'],
    ['nationality', 'Nationality'], ['source', 'Lead source', META.sources],
    S('Profile'), ['type', 'Client type', META.contactTypes], ['status', 'Status', META.contactStatus], ['temperature', 'Temperature', META.temperatures], ['agent_id', 'Assigned agent', META.team],
    S('Requirements'), ['budget_min', 'Budget from (AED)', 'number'], ['budget_max', 'Budget to (AED)', 'number'], ['property_type', 'Property type', META.propertyTypes], ['beds', 'Bedrooms', 'number'],
    ['areas', 'Preferred areas', 'text', { list: 'communities', full: true }], ['golden_visa', 'Interested in Golden Visa', 'checkbox', { full: true }],
    S('Follow-up'), ['next_follow_up', 'Next follow-up', 'datetime-local', { full: true }], ['photo_url', 'Photo URL', 'text', { full: true }], ['notes', 'Notes', 'textarea'],
  ],
  deals: async () => {
    const [contacts, props] = await Promise.all([api('/contacts'), api('/properties')]);
    return [
      ['title', 'Deal name', 'text', { required: true, full: true }], ['service', 'Service line', META.services], ['stage', 'Stage', STAGES()],
      ['contact_id', 'Client', contacts], ['property_id', 'Property', props], ['value', 'Deal value (AED)', 'number'], ['commission_pct', 'Commission %', 'number'],
      ['agent_id', 'Agent', META.team], ['expected_close', 'Expected close', 'date'], ['lost_reason', 'Lost reason', 'text', { full: true }], ['notes', 'Notes', 'textarea'],
    ];
  },
  properties: () => [
    S('Listing'), ['title', 'Title', 'text', { required: true, full: true }], ['listing_type', 'Listing type', META.listingTypes], ['status', 'Status', META.propertyStatus],
    ['category', 'Category', META.categories], ['property_type', 'Property type', META.propertyTypes], ['developer', 'Developer', META.developers], ['community', 'Community', META.communities],
    S('Specs & price'), ['price', 'Price / annual rent (AED)', 'number'], ['size_sqft', 'Size (sq ft)', 'number'], ['beds', 'Bedrooms', 'number'], ['baths', 'Bathrooms', 'number'],
    ['payment_plan', 'Payment plan'], ['handover', 'Handover'], ['expected_yield', 'Expected yield %', 'number'], ['agent_id', 'Listing agent', META.team],
    S('Media'), ['image_url', 'Cover image URL', 'text', { full: true }], ['gallery', 'Gallery image URLs (comma-separated)', 'text', { full: true }], ['url', 'Website link', 'text', { full: true }], ['exclusive', 'Exclusive listing', 'checkbox', { full: true }],
  ],
  tasks: async () => {
    const [contacts, deals] = await Promise.all([api('/contacts'), api('/deals')]);
    return [
      ['title', 'What needs to happen?', 'text', { required: true, full: true }], ['due_at', 'Due', 'datetime-local'], ['priority', 'Priority', META.priorities],
      ['agent_id', 'Owner', META.team], ['contact_id', 'Client', contacts], ['deal_id', 'Deal', deals, { full: true }],
    ];
  },
  activities: () => [['type', 'Type', META.activityTypes], ['agent_id', 'By', META.team], ['summary', 'What happened?', 'textarea', { required: true }]],
};
const LABEL = { contacts: 'lead', deals: 'deal', properties: 'property', tasks: 'task', activities: 'activity' };
const toLocalInput = (s) => { const d = toDate(s); if (!d) return ''; return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const fromLocalInput = (v) => (v ? new Date(v).toISOString().replace('T', ' ').slice(0, 19) : null);

async function openForm(entity, record = {}, onSaved) {
  const fields = await FIELDS[entity]();
  const isEdit = !!record.id;
  const defaults = { contacts: { type: 'Buyer', status: 'New', temperature: 'Warm' }, deals: { stage: 'Inquiry' }, tasks: { priority: 'Medium' }, activities: { type: 'Call' }, properties: { listing_type: 'Sale', status: 'Available', category: 'Residential' } }[entity];
  const rec = { ...defaults, ...record };
  const body = `<form class="form" id="f">${fields.map(([k, label, type = 'text', o = {}]) => {
    if (k === '__section') return `<div class="section">${label}</div>`;
    const v = rec[k];
    const full = o.full || type === 'textarea' ? 'full' : '';
    let input;
    if (Array.isArray(type)) input = `<select name="${k}">${opts(type, v)}</select>`;
    else if (type === 'textarea') input = `<textarea name="${k}" rows="3" ${o.required ? 'required' : ''}>${esc(v)}</textarea>`;
    else if (type === 'checkbox') return `<label class="toggle ${full}"><input type="checkbox" name="${k}" ${v ? 'checked' : ''}> ${label}</label>`;
    else if (type === 'datetime-local') input = `<input type="datetime-local" name="${k}" value="${esc(toLocalInput(v))}">`;
    else input = `<input type="${type}" name="${k}" value="${esc(v)}" ${o.required ? 'required' : ''} ${o.list ? `list="${o.list}"` : ''} step="any">`;
    return `<div class="${full}"><label>${label}</label>${input}</div>`;
  }).join('')}<datalist id="communities">${META.communities.map((c) => `<option value="${esc(c)}">`).join('')}</datalist></form>`;
  const foot = `${isEdit && entity !== 'activities' ? `<button class="btn danger" id="del">Delete</button>` : ''}<span class="grow"></span>
    <button class="btn light" data-close2>Cancel</button><button class="btn brand" id="save">${isEdit ? 'Save changes' : 'Create ' + LABEL[entity]}</button>`;
  const d = drawer(`${isEdit ? 'Edit' : 'New'} ${LABEL[entity]}`, body, foot);
  $('[data-close2]', d).onclick = closeAll;
  if (entity === 'deals') {
    const svc = $('[name=service]', d), com = $('[name=commission_pct]', d);
    svc.onchange = () => { if (!isEdit || !com.value) com.value = META.defaultCommission[svc.value] ?? ''; };
  }
  if ($('#del', d)) $('#del', d).onclick = async () => {
    if (!confirm(`Delete this ${LABEL[entity]}? This cannot be undone.`)) return;
    await api(`/${entity}/${record.id}`, { method: 'DELETE' }); closeAll(); toast('Deleted');
    location.hash = { contacts: '#/contacts', deals: '#/pipeline', properties: '#/properties' }[entity] || location.hash; render();
  };
  const save = async () => {
    const form = $('#f', d); if (!form.reportValidity()) return;
    const out = { ...(record._preset || {}) };
    for (const [k, , type] of fields) {
      if (k === '__section') continue;
      const el = form.elements[k];
      out[k] = type === 'checkbox' ? (el.checked ? 1 : 0) : type === 'datetime-local' ? fromLocalInput(el.value) : el.value;
    }
    try {
      const saved = await api(isEdit ? `/${entity}/${record.id}` : `/${entity}`, { method: isEdit ? 'PUT' : 'POST', body: out });
      closeAll(); toast(isEdit ? 'Changes saved' : `${LABEL[entity][0].toUpperCase() + LABEL[entity].slice(1)} created`);
      onSaved ? onSaved(saved) : render();
    } catch (e) { alert(e.message); }
  };
  $('#save', d).onclick = save;
  $('#f', d).onsubmit = (e) => { e.preventDefault(); save(); };
}

function askLostReason() {
  return new Promise((resolve) => {
    const d = drawer('Mark deal as lost', `<form class="form" id="lf"><div class="full"><label>Why was it lost?</label><textarea name="r" rows="4" placeholder="e.g. Chose another agency, budget changed, bought off-market…"></textarea></div></form>`,
      `<span class="grow"></span><button class="btn light" id="lc">Cancel</button><button class="btn" style="background:var(--red)" id="lo">Mark as lost</button>`);
    $('#lc', d).onclick = () => { closeAll(); resolve(null); };
    scrim.onclick = () => { closeAll(); resolve(null); scrim.onclick = closeAll; };
    $('#lo', d).onclick = () => { const v = $('[name=r]', d).value; closeAll(); scrim.onclick = closeAll; resolve(v || 'Not specified'); };
  });
}
async function setStage(id, stage) {
  const body = { stage };
  if (stage === 'Lost') { const r = await askLostReason(); if (r === null) return false; body.lost_reason = r; }
  await api('/deals/' + id, { method: 'PUT', body });
  toast(stage === 'Won' ? 'Deal won — congratulations!' : `Moved to ${stage}`);
  return true;
}

// ---------- command palette ----------
let palSel = 0;
function openPalette() {
  closeAll(); scrim.classList.add('open'); $('#palette').classList.add('open');
  const inp = $('#pal-input'); inp.value = ''; renderPalette(''); setTimeout(() => inp.focus(), 60);
}
const QUICK = [
  ['#/', 'home', 'Go to Dashboard'], ['#/briefing', 'spark', 'Play owner briefing'], ['#/pipeline', 'kanban', 'Open pipeline'],
  ['new:contacts', 'userplus', 'Create new lead'], ['new:deals', 'plus', 'Create new deal'], ['new:tasks', 'checksq', 'Create new task'],
];
let palTimer;
async function renderPalette(q) {
  const res = $('#pal-res');
  let html = '';
  if (q.length < 2) {
    html = `<div class="grp">Quick actions</div>` + QUICK.map(([h, i, l]) => `<a href="${h}"><span class="th">${icon(i)}</span>${l}</a>`).join('');
  } else {
    const r = await api('/search?q=' + encodeURIComponent(q));
    const sec = (title, items) => (items.length ? `<div class="grp">${title}</div>` + items.join('') : '');
    html = sec('Clients', r.contacts.map((c) => `<a href="#/contacts/${c.id}">${avatar(c.name, '', c.photo_url)}<div class="grow"><div>${esc(c.name)}</div><div class="xs muted">${esc(c.type)} · ${esc(c.phone || '')}</div></div></a>`))
      + sec('Deals', r.deals.map((d) => `<a href="#/deals/${d.id}"><span class="th">${icon('kanban')}</span><div class="grow"><div>${esc(d.title)}</div><div class="xs muted">${esc(d.stage)} · ${aed(d.value)}</div></div></a>`))
      + sec('Properties', r.properties.map((p) => `<a href="#/properties/${p.id}"><span class="th" style="${p.image_url ? `background-image:url('${esc(p.image_url)}')` : ''}">${p.image_url ? '' : icon('building')}</span><div class="grow"><div>${esc(p.title)}</div><div class="xs muted">${esc(p.community || '')} · ${aed(p.price)}</div></div></a>`));
    if (!html) html = `<div class="empty">No results for “${esc(q)}”</div>`;
  }
  res.innerHTML = html; palSel = 0; highlight();
  $$('a', res).forEach((a) => (a.onclick = (e) => {
    const h = a.getAttribute('href');
    if (h.startsWith('new:')) { e.preventDefault(); closeAll(); openForm(h.slice(4)); } else closeAll();
  }));
}
const highlight = () => $$('#pal-res a').forEach((a, i) => a.classList.toggle('sel', i === palSel));
$('#pal-input').oninput = (e) => { clearTimeout(palTimer); palTimer = setTimeout(() => renderPalette(e.target.value.trim()), 140); };
$('#pal-input').onkeydown = (e) => {
  const items = $$('#pal-res a');
  if (e.key === 'ArrowDown') { palSel = Math.min(items.length - 1, palSel + 1); highlight(); e.preventDefault(); }
  if (e.key === 'ArrowUp') { palSel = Math.max(0, palSel - 1); highlight(); e.preventDefault(); }
  if (e.key === 'Enter' && items[palSel]) items[palSel].click(), (items[palSel].getAttribute('href').startsWith('#') && (location.hash = items[palSel].getAttribute('href')));
};

// ---------- notifications ----------
const EVENT_ICON = { 'lead.created': 'userplus', 'lead.repeat': 'users', 'deal.stage': 'trend', 'deal.created': 'plus', 'task.done': 'check' };
async function openNotif() {
  const pop = $('#notif');
  if (pop.classList.contains('open') && pop.dataset.kind === 'notif') return closeAll();
  closeAll();
  const since = new Date(Date.now() - 7 * 864e5).toISOString().replace('T', ' ').slice(0, 19);
  const ev = (await api(`/events?since=${encodeURIComponent(since)}`)).reverse().slice(0, 12);
  const r = $('#open-notif').getBoundingClientRect();
  pop.style.left = Math.max(12, r.right - Math.min(380, innerWidth - 24)) + 'px'; pop.style.top = r.bottom + 10 + 'px'; pop.dataset.kind = 'notif';
  pop.innerHTML = `<div class="card-head" style="margin-bottom:6px"><h3 class="card-title">Notifications</h3><span class="card-sub">last 7 days</span></div>
    <ul class="feed">${ev.map((e) => `<li><span class="ic i${e.importance}">${icon(EVENT_ICON[e.kind] || 'bell', 'sm')}</span><div>${esc(e.message)}<time>${rel(e.created_at)}</time></div></li>`).join('') || '<li class="empty">All quiet.</li>'}</ul>`;
  pop.classList.add('open');
  localStorage.setItem('notifSeen', new Date().toISOString());
  $('#open-notif .dot')?.remove();
}
async function refreshNotifDot() {
  const seen = localStorage.getItem('notifSeen') || '1970-01-01T00:00:00Z';
  const ev = await api(`/events?since=${encodeURIComponent(seen.replace('T', ' ').slice(0, 19))}&min_importance=2`);
  const btn = $('#open-notif');
  if (ev.length && !$('.dot', btn)) btn.insertAdjacentHTML('beforeend', '<span class="dot"></span>');
}
document.addEventListener('click', (e) => { if ($('#notif').classList.contains('open') && !e.target.closest('#notif, #open-notif, #me')) $('#notif').classList.remove('open'); });

// ============================================================ charts
function bars(rows) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const hi = rows.reduce((m, r, i) => (r.value > rows[m].value && r.key !== 'Won' ? i : m), 0);
  return `<div class="bars">${rows.map((r, i) => `<div class="b" title="${esc(r.key)}: ${aed(r.value)} · ${r.n} deals">
      <div class="col ${i === hi ? 'hi' : ''} ${r.key === 'Won' ? 'hatch' : ''}" style="height:${Math.max(4, (r.value / max) * 100)}%">${i === hi ? `<span class="tip">${aed(r.value)}</span>` : ''}</div>
      <span class="lb">${esc(r.key)}</span></div>`).join('')}</div>`;
}
function donut(segs, total, label) {
  const R = 62, C = 2 * Math.PI * R, sum = segs.reduce((a, s) => a + s.n, 0) || 1, gap = segs.filter((s) => s.n).length > 1 ? 6 : 0;
  let off = 0;
  const arcs = segs.filter((s) => s.n).map((s) => {
    const len = (s.n / sum) * C;
    const a = `<circle cx="75" cy="75" r="${R}" fill="none" stroke="${s.color}" stroke-width="13" stroke-linecap="round" stroke-dasharray="${Math.max(0.1, len - gap - 6)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 75 75)"/>`;
    off += len; return a;
  }).join('');
  return `<div class="donut"><svg viewBox="0 0 150 150" width="150" height="150"><circle cx="75" cy="75" r="${R}" fill="none" style="stroke:var(--soft-2)" stroke-width="13"/>${arcs}</svg>
    <div class="c"><div><div class="num">${total}</div><small>${label}</small></div></div></div>`;
}
function lineChart(points) {
  const W = 400, H = 130, pad = 8, max = Math.max(2, ...points.map((p) => p.n));
  const x = (i) => pad + (i * (W - 2 * pad)) / (points.length - 1), y = (n) => H - 18 - (n / max) * (H - 34);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.n).toFixed(1)}`).join(' ');
  const area = `${path} L${x(points.length - 1)},${H - 18} L${x(0)},${H - 18} Z`;
  return `<div class="line-chart"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <defs><linearGradient id="lg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e6b93f" stop-opacity=".22"/><stop offset="1" stop-color="#e6b93f" stop-opacity="0"/></linearGradient></defs>
    ${points.map((p, i) => `<line x1="${x(i)}" x2="${x(i)}" y1="6" y2="${H - 18}" style="stroke:var(--line)" stroke-dasharray="3 4"/>`).join('')}
    <path d="${area}" fill="url(#lg)"/><path d="${path}" fill="none" stroke="#e6b93f" stroke-width="2.2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
    ${points.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.n)}" r="3.6" style="fill:var(--card)" stroke="#e6b93f" stroke-width="2" vector-effect="non-scaling-stroke"><title>${p.day}: ${p.n} leads</title></circle>`).join('')}
    ${points.map((p, i) => (i % 2 === (points.length - 1) % 2 ? `<text x="${x(i)}" y="${H - 2}" text-anchor="middle" font-size="10" style="fill:var(--ink-3)">${new Date(p.day).toLocaleDateString('en-GB', { weekday: 'short' })}</text>` : '')).join('')}
  </svg></div>`;
}

// ============================================================ views
async function Dashboard() {
  const d = await api('/dashboard'); const m = d.metrics;
  const mine = (agent) => ME.is_owner || agent === ME.name;
  d.hot = d.hot.filter((c) => mine(c.agent)); d.attention = d.attention.filter((t) => mine(t.agent));
  const myTasks = ME.is_owner ? [] : (await api('/tasks?done=0&agent_id=' + ME.id));
  const myOverdue = myTasks.filter(isOverdue), myNext = myTasks.find((t) => !isOverdue(t));
  const hour = Number(new Date().toLocaleString('en-GB', { timeZone: 'Asia/Dubai', hour: '2-digit', hour12: false }));
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const targetPct = m.monthlyTarget ? Math.min(100, Math.round((100 * m.wonMonthCommission) / m.monthlyTarget)) : 0;
  const weightedPct = m.pipeline ? Math.round((100 * m.weighted) / m.pipeline) : 0;
  const closingSoon = d.byStage.filter((s) => ['Agreement', 'Transfer'].includes(s.stage)).reduce((a, s) => a + s.n, 0);
  const stages = STAGES().filter((s) => s !== 'Lost').map((k) => ({ key: k, ...(d.byStage.find((x) => x.stage === k) || { n: 0, value: 0 }) }));
  const st = Object.fromEntries(d.byStatus.map((s) => [s.status, s.n]));
  const segs = [
    { label: 'New', n: (st.New || 0) + (st.Contacted || 0), color: '#8b74e8' },
    { label: 'In progress', n: (st.Qualified || 0) + (st.Nurturing || 0), color: '#e6a23c' },
    { label: 'Clients', n: st.Client || 0, color: '#1d5a43' },
    { label: 'Lost', n: st.Lost || 0, color: '#cfd8d4' },
  ];
  const totalContacts = segs.reduce((a, s) => a + s.n, 0);
  const maxSrc = Math.max(1, ...d.bySource.map((s) => s.n));

  view.innerHTML = `<div class="g12 dash fade-in">
    <section class="s8 hero">
      <div>
        <div class="hello"><span>${new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Dubai', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span><span class="sep"></span><span>${greet}, ${esc(firstName(ME.name))}</span></div>
        <div class="big-metrics">
          <div><div class="lbl">Open pipeline</div><div class="num" style="font-size:46px"><span class="cur">AED</span>${short(m.pipeline)}</div></div>
          <div><div class="lbl">Expected commission</div><div class="num" style="font-size:46px"><span class="cur">AED</span>${short(m.expectedCommission)}</div></div>
        </div>
        <div class="pastels">
          <a class="pastel sage" href="#/team"><div class="head">${icon('layers', 'sm')} Commission this month</div>
            <div class="foot"><span class="num">${short(m.wonMonthCommission)}</span><span class="small ink2">${targetPct}% of target</span></div>
            <div class="progress"><span style="width:${targetPct}%"></span></div></a>
          <a class="pastel aqua" href="#/pipeline"><div class="head">${icon('coins', 'sm')} Weighted forecast</div>
            <div class="foot"><span class="num">${short(m.weighted)}</span><span class="small ink2">${weightedPct}%</span></div>
            <div class="progress"><span style="width:${weightedPct}%"></span></div></a>
        </div>
      </div>
      ${ME.is_owner ? `<a class="hero-img" href="#/briefing" style="background-image:url('/img/stock/sky3.jpg')">
        <div style="position:absolute;top:16px;left:16px">${tag('CEO · Owner briefing', 'glass')}</div>
        <div class="glass row"><div class="grow"><div class="t">Your daily briefing is ready</div>
          <div class="s">${m.leadsToday} new leads · ${closingSoon} near closing · ${m.overdueTasks} overdue</div></div>
          <span class="play">${icon('play')}</span></div>
      </a>` : `<a class="hero-img" href="#/tasks" style="background-image:url('/img/stock/off3.jpg')">
        <div style="position:absolute;top:16px;left:16px">${tag('My day', 'glass')}</div>
        <div class="glass"><div class="t">${myTasks.length} open task${myTasks.length === 1 ? '' : 's'} · ${myOverdue.length} overdue</div>
          <div class="s">${myNext ? 'Next: ' + esc(myNext.title) + ' · ' + fmt(myNext.due_at) : 'Nothing scheduled — time to prospect.'}</div></div>
      </a>`}
    </section>

    <section class="s4 card stretch" style="grid-row: span 2; position:relative; min-height:560px">
      <div style="position:absolute; inset:22px; display:flex; flex-direction:column">
        <div class="card-head"><h3 class="card-title">Listing board</h3><a class="tag" href="#/properties">View all ${icon('arrow', 'sm')}</a></div>
        <div style="overflow-y:auto; flex:1; margin-right:-8px; padding-right:8px">
          ${d.listings.map((p) => `<a class="listing" href="#/properties/${p.id}">
            <div ${photo(p)}><div class="tags">${tag(p.listing_type === 'Offplan' ? 'Off-plan' : p.listing_type, 'glass')}${p.exclusive ? tag('Exclusive', 'glass') : ''}</div>${p.image_url ? '' : icon('building', 'lg')}</div>
            <div class="row between" style="margin-top:12px"><span class="price">${aed(p.price)}${p.listing_type === 'Rent' ? ' <small>/year</small>' : ''}</span>${tag(p.status)}</div>
            <div style="font-weight:500;margin-top:4px" class="ellipsis">${esc(p.title)}</div>
            <div class="small muted ellipsis">${esc([p.community, p.developer].filter(Boolean).join(' · '))}</div>
            <div class="specs">${p.beds ? `<span>${icon('bed', 'sm')} ${p.beds} bd</span>` : ''}${p.baths ? `<span>${icon('bath', 'sm')} ${p.baths} ba</span>` : ''}${p.size_sqft ? `<span>${icon('area', 'sm')} ${Number(p.size_sqft).toLocaleString()} ft²</span>` : ''}${p.expected_yield ? `<span>${icon('trend', 'sm')} ${p.expected_yield}%</span>` : ''}</div>
          </a>`).join('')}
        </div>
      </div>
    </section>

    <section class="s4 card">
      <div class="card-head"><div><h3 class="card-title">Pipeline by stage</h3><div class="card-sub">${m.openDeals} open deals</div></div><a class="go" href="#/pipeline">${icon('arrow', 'sm')}</a></div>
      ${bars(stages)}
    </section>
    <section class="s4 card">
      <div class="card-head"><div><h3 class="card-title">${ME.is_owner ? 'Hot leads' : 'My hot leads'}</h3><div class="card-sub">Follow up first</div></div><a class="go" href="#/contacts?temperature=Hot">${icon('arrow', 'sm')}</a></div>
      ${d.hot.slice(0, 4).map((c) => `<a class="person" href="#/contacts/${c.id}">${avatar(c.name)}
        <div class="grow"><div class="name ellipsis">${esc(c.name)}</div><div class="meta ellipsis">${esc(c.type)} · ${c.budget_max ? aed(c.budget_max) : 'no budget'} · ${esc(c.agent || '')}</div></div>
        ${c.open_deals ? `<span class="bubble" title="Open deals">${c.open_deals}</span>` : ''}</a>`).join('') || '<div class="empty">No hot leads right now</div>'}
    </section>

    <section class="s7 card">
      <div class="card-head"><div><h3 class="card-title">Needs attention</h3><div class="card-sub">Overdue follow-ups and paperwork</div></div><a class="go" href="#/tasks">${icon('arrow', 'sm')}</a></div>
      ${d.attention.length ? `<table>${d.attention.map((t) => `<tr class="click" data-href="${t.contact_id ? '#/contacts/' + t.contact_id : '#/tasks'}">
        <td><div style="font-weight:500" class="ellipsis">${esc(t.title)}</div><div class="xs muted">${esc(t.client || t.deal || '')}</div></td>
        <td><div class="row" style="gap:8px">${avatar(t.agent || '', 'sm')}<span class="small">${esc(t.agent || '')}</span></div></td>
        <td class="small late" style="white-space:nowrap">${lateBy(t.due_at)}</td>
        <td style="text-align:right">${tag(PRIORITY[t.priority], TONE[t.priority])}</td></tr>`).join('')}</table>` : '<div class="empty">Nothing overdue. Nice.</div>'}
    </section>
    <section class="s5 card">
      <div class="card-head"><div><h3 class="card-title">Client base</h3><div class="card-sub">By relationship stage</div></div><a class="go" href="#/contacts">${icon('arrow', 'sm')}</a></div>
      <div class="donut-wrap">${donut(segs, totalContacts, 'contacts')}
        <div class="legend">${segs.map((s) => `<div><div class="num">${s.n}</div><small><i style="background:${s.color}"></i>${s.label}</small></div>`).join('')}</div></div>
    </section>

    <section class="s4 card">
      <div class="card-head"><div><h3 class="card-title">New leads</h3><div class="card-sub">Last 14 days</div></div><span class="num" style="font-size:26px">${d.leadsByDay.reduce((a, p) => a + p.n, 0)}</span></div>
      ${lineChart(d.leadsByDay)}
    </section>
    <section class="s4 card">
      <div class="card-head"><div><h3 class="card-title">Lead sources</h3><div class="card-sub">Where clients find Winforth</div></div></div>
      ${d.bySource.slice(0, 6).map((s) => `<div class="source-row"><span class="ellipsis">${esc(s.source || 'Unknown')}</span><div class="meter"><span style="width:${(100 * s.n) / maxSrc}%"></span></div><span class="small ink2" style="text-align:right">${s.n}</span></div>`).join('')}
    </section>
    <section class="s4 card">
      <div class="card-head"><div><h3 class="card-title">Activity</h3><div class="card-sub">Across the team</div></div></div>
      <ul class="feed">${d.events.slice(0, 5).map((e) => `<li><span class="ic i${e.importance}">${icon(EVENT_ICON[e.kind] || 'bell', 'sm')}</span><div class="grow">${esc(e.message)}<time>${rel(e.created_at)}</time></div></li>`).join('')}</ul>
    </section>

    <section class="s12 card">
      <div class="card-head"><div><h3 class="card-title">Team performance</h3><div class="card-sub">This month · ${d.agents.length} people across 3 offices</div></div>
        <div class="row"><div class="avatars">${d.agents.map((a) => avatar(a.name, 'sm')).join('')}</div><a class="go" href="#/team">${icon('arrow', 'sm')}</a></div></div>
      <table><tr><th>Agent</th><th>Open pipeline</th><th style="width:28%">Commission vs target</th><th>Leads</th><th style="text-align:right">Overdue</th></tr>
      ${d.agents.map((a) => { const pct = a.monthly_target ? Math.min(100, (100 * a.commission_month) / a.monthly_target) : 0;
        return `<tr class="click" data-href="#/contacts?agent_id=${a.id}"><td><div class="row">${avatar(a.name)}<div><div style="font-weight:500">${esc(a.name)}</div><div class="xs muted">${esc(a.role)}</div></div></div></td>
        <td style="font-weight:500">${aed(a.pipeline)}</td>
        <td class="wide-m">${a.monthly_target ? `<div class="row"><div class="progress plain grow" style="margin:0"><span style="width:${pct}%"></span></div><span class="xs ink2" style="width:110px">${aed(a.commission_month)} / ${short(a.monthly_target)}</span></div>` : '<span class="muted small">No target</span>'}</td>
        <td class="hide-m">${a.leads}</td><td style="text-align:right">${a.overdue ? tag(`${a.overdue} overdue`, 'red') : tag('On track', 'green')}</td></tr>`; }).join('')}</table>
    </section>
  </div>`;
  $$('tr[data-href]').forEach((tr) => (tr.onclick = () => (location.hash = tr.dataset.href)));
}

async function Briefing() {
  if (!ME.is_owner) {
    view.innerHTML = `<div class="locked fade-in"><div class="lock-ic">${icon('spark', 'lg')}</div><h1>Owner briefing</h1>
      <p class="ink2">The daily briefing and voice manager are reserved for the CEO.<br>Switch profile from the top-right menu to preview it.</p>
      <a class="btn brand" href="#/">Back to dashboard</a></div>`;
    return;
  }
  const b = await api('/briefing');
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  view.innerHTML = `<div class="fade-in">
    <section class="brief-hero">
      <div class="orb" id="orb" title="Play briefing"></div>
      <div class="grow">
        <div class="eyebrow">Owner briefing · voice manager preview</div>
        <h1>${esc(b.greeting)}, ${esc(firstName(ME.name))}.</h1>
        <div class="headline">${esc(b.headline)}</div>
        <div class="row" style="margin-top:22px;flex-wrap:wrap">
          <button class="btn white" id="play">${icon('play', 'sm').replace('class="i sm"', 'class="i sm" style="fill:currentColor;stroke:none"')} Play briefing</button>
          <button class="btn glassy" id="stop">${icon('stop', 'sm')} Stop</button>
          <button class="btn glassy" id="refresh">${icon('refresh', 'sm')} Refresh</button>
        </div>
      </div>
    </section>
    <section style="max-width:860px;margin:24px auto 28px">
      <div class="ask">${icon('spark')}<input id="q" placeholder="Ask anything about the business…">
        ${SR ? `<button class="btn light icon" id="mic" title="Speak">${icon('mic')}</button>` : ''}<button class="btn brand icon" id="ask" title="Ask">${icon('send')}</button></div>
      <div class="chips">${["What's closing this week?", 'Anything overdue?', 'How is the pipeline?', 'New leads today', 'Tell me about Khalid', 'How is the team doing?']
        .map((c) => `<button class="chip">${c}</button>`).join('')}</div>
      <div id="answer"></div>
    </section>
    <div class="masonry">
      ${b.sections.map((s) => `<div class="card"><div class="card-head"><h3 class="card-title">${esc(s.title)}</h3>${s.items.length ? `<span class="tag">${s.items.length}</span>` : ''}</div>
        ${s.items.length ? s.items.map((i) => `<div class="bitem ${i.severity || ''}"><span class="d"></span><div>${i.link ? `<a href="${i.link}">${esc(i.text)}</a>` : esc(i.text)}</div></div>`).join('') : `<div class="empty" style="text-align:left;padding:4px 0">${esc(s.empty || '—')}</div>`}
      </div>`).join('')}
      <details class="card"><summary class="card-title" style="cursor:pointer;font-size:15px">Spoken script</summary><p class="ink2" style="margin:12px 0 0">${esc(b.speech)}</p></details>
    </div></div>`;

  const orb = $('#orb');
  const speak = (text) => {
    if (!('speechSynthesis' in window)) return toast('Speech is not supported in this browser');
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voices = speechSynthesis.getVoices();
    const v = voices.find((v) => /en-GB/i.test(v.lang) && /daniel|arthur|male/i.test(v.name)) || voices.find((v) => /en-GB/.test(v.lang));
    if (v) u.voice = v; u.rate = 1.02;
    u.onstart = () => orb.classList.add('speaking'); u.onend = u.onerror = () => orb.classList.remove('speaking');
    speechSynthesis.speak(u);
  };
  $('#play').onclick = orb.onclick = () => speak(b.speech);
  $('#stop').onclick = () => { speechSynthesis.cancel(); orb.classList.remove('speaking'); };
  $('#refresh').onclick = render;
  const ask = async (q) => {
    if (!q) return;
    $('#q').value = q;
    const r = await api('/assistant/ask?q=' + encodeURIComponent(q));
    $('#answer').innerHTML = `<div class="answer fade-in"><span class="avatar" style="background:var(--brand);color:#fff">${icon('spark', 'sm')}</span><div><div class="q">${esc(q)}</div>${esc(r.answer)}</div></div>`;
    speak(r.answer);
  };
  $('#ask').onclick = () => ask($('#q').value.trim());
  $('#q').onkeydown = (e) => e.key === 'Enter' && ask($('#q').value.trim());
  $$('.chip').forEach((c) => (c.onclick = () => ask(c.textContent)));
  if (SR && $('#mic')) $('#mic').onclick = () => {
    const rec = new SR(); rec.lang = 'en-US'; orb.classList.add('listening');
    rec.onresult = (e) => ask(e.results[0][0].transcript);
    rec.onend = () => orb.classList.remove('listening'); rec.start();
  };
}

async function Contacts() {
  const q = qs();
  const rows = await api('/contacts?' + new URLSearchParams([...q].filter(([k, v]) => v && k !== 'text')));
  const text = (q.get('text') || '').toLowerCase();
  const list = text ? rows.filter((c) => [c.name, c.phone, c.email, c.areas, c.nationality].join(' ').toLowerCase().includes(text)) : rows;
  const temp = q.get('temperature') || '';
  const sel = (k, label, items) => `<select class="select-pill ${q.get(k) ? 'set' : ''}" data-f="${k}">${opts(items, q.get(k), label)}</select>`;
  const link = (k, v) => { const p = qs(); v ? p.set(k, v) : p.delete(k); return '#/contacts' + (p.toString() ? '?' + p : ''); };

  view.innerHTML = `<div class="fade-in">
    <div class="page-head"><div><h1>Leads &amp; clients</h1><div class="sub">${list.length} of ${rows.length} contacts</div></div>
      <div class="actions"><button class="btn brand" data-act="new">${icon('plus', 'sm')} New lead</button></div></div>
    <div class="toolbar">
      <label class="search-pill">${icon('search', 'sm')}<input data-f="text" placeholder="Name, phone, area…" value="${esc(q.get('text') || '')}"></label>
      <div class="seg">${['', 'Hot', 'Warm', 'Cold'].map((t) => `<a class="${t === temp ? 'on' : ''}" href="${link('temperature', t)}">${t ? `<span class="tdot" style="background:${{ Hot: 'var(--red)', Warm: '#e3a24c', Cold: 'var(--aqua-ink)' }[t]}"></span>` : ''}${t || 'All'}</a>`).join('')}</div>
      ${sel('type', 'All types', META.contactTypes)}${sel('status', 'Any status', META.contactStatus)}${sel('source', 'All sources', META.sources)}${sel('agent_id', 'All agents', META.team)}
      ${[...q.keys()].length ? `<a class="btn ghost sm" href="#/contacts">Clear</a>` : ''}
    </div>
    <div class="card" style="padding:14px 18px">
      ${list.length ? `<table><tr><th>Client</th><th>Type</th><th>Status</th><th>Budget</th><th>Looking for</th><th>Agent</th><th>Follow-up</th></tr>
      ${list.map((c) => { const od = c.next_follow_up && toDate(c.next_follow_up) < new Date();
        return `<tr class="click" data-id="${c.id}">
        <td><div class="row">${avatar(c.name)}<div class="grow"><div class="row" style="gap:6px"><b style="font-weight:500">${esc(c.name)}</b>${c.golden_visa ? tag('Golden Visa', 'sand') : ''}</div><div class="xs muted">${esc(c.source || '')}${c.nationality ? ' · ' + esc(c.nationality) : ''}</div></div></div></td>
        <td><span class="small">${esc(c.type)}</span></td>
        <td><div class="row" style="gap:6px">${tag(c.status)}${tag(c.temperature, TONE[c.temperature], true)}</div></td>
        <td class="small" style="white-space:nowrap">${c.budget_max ? `${short(c.budget_min)} – ${short(c.budget_max)}` : '<span class="muted">—</span>'}</td>
        <td class="small hide-m"><div>${esc([c.beds ? c.beds + 'BR' : '', c.property_type].filter(Boolean).join(' ') || '—')}</div><div class="xs muted ellipsis" style="max-width:200px">${esc(c.areas || '')}</div></td>
        <td>${c.agent ? `<div class="row" style="gap:8px">${avatar(c.agent, 'xs')}<span class="small">${esc(c.agent)}</span></div>` : tag('Unassigned', 'amber')}</td>
        <td class="small ${od ? 'late' : ''}" style="white-space:nowrap">${c.next_follow_up ? (od ? lateBy(c.next_follow_up) : rel(c.next_follow_up)) : '<span class="muted">—</span>'}</td></tr>`; }).join('')}</table>`
      : `<div class="empty">No contacts match these filters.</div>`}
    </div></div>`;
  const apply = () => { const p = qs(); $$('[data-f]').forEach((el) => (el.value ? p.set(el.dataset.f, el.value) : p.delete(el.dataset.f))); location.hash = '#/contacts' + (p.toString() ? '?' + p : ''); };
  $$('select[data-f]').forEach((el) => (el.onchange = apply));
  $('input[data-f]').onkeydown = (e) => e.key === 'Enter' && apply();
  $$('tr[data-id]').forEach((tr) => (tr.onclick = () => (location.hash = '#/contacts/' + tr.dataset.id)));
  $('[data-act=new]').onclick = () => openForm('contacts');
}

const timeline = (acts) => acts.length ? `<ul class="timeline">${acts.map((a) => `<li><span class="ic">${icon(ACT_ICON[a.type] || 'note', 'sm')}</span>
  <div class="body"><div class="row" style="gap:6px"><b style="font-weight:600">${esc(a.type)}</b><span class="when">· ${esc(a.agent || 'System')} · ${rel(a.created_at)}</span></div><div class="ink2">${esc(a.summary)}</div></div></li>`).join('')}</ul>`
  : '<div class="empty">No activity yet. Log the first call or viewing.</div>';
const taskRows = (tasks, showClient = true) => tasks.length ? tasks.map((t) => `<div class="task ${t.done ? 'done' : ''}">
  <button class="check ${t.done ? 'on' : ''}" data-task="${t.id}" data-done="${t.done ? 1 : 0}" title="${t.done ? 'Reopen' : 'Complete'}">${icon('check', 'sm')}</button>
  <div class="grow"><div class="tt ellipsis">${esc(t.title)}</div><div class="xs muted ellipsis">${showClient && t.client ? esc(t.client) + ' · ' : ''}<span class="${isOverdue(t) ? 'late' : ''}">${t.due_at ? (isOverdue(t) ? lateBy(t.due_at) : fmt(t.due_at)) : 'No due date'}</span></div></div>
  ${t.agent ? avatar(t.agent, 'xs') : ''}${!t.done ? tag(PRIORITY[t.priority], TONE[t.priority]) : ''}</div>`).join('') : '<div class="empty">No tasks.</div>';
const bindTasks = (after) => $$('[data-task]').forEach((b) => (b.onclick = async (e) => {
  e.stopPropagation(); const done = b.dataset.done === '1' ? 0 : 1;
  await api('/tasks/' + b.dataset.task, { method: 'PUT', body: { done } }); toast(done ? 'Task completed' : 'Task reopened'); refreshBadge(); after();
}));

async function ContactDetail(id) {
  const [c, matches] = await Promise.all([api('/contacts/' + id), api(`/contacts/${id}/matches`)]);
  const phone = (c.phone || '').replace(/\D/g, '');
  view.innerHTML = `<div class="fade-in">
    <a class="back" href="#/contacts">${icon('left', 'sm')} Leads &amp; clients</a>
    <div class="page-head" data-photo="${STOCK('int4')}" style="align-items:center">
      <div class="profile-top">${avatar(c.name, 'lg')}<div><h1>${esc(c.name)}</h1>
        <div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">${tag(c.type, 'dark')}${tag(c.status)}${tag(c.temperature, TONE[c.temperature], true)}${c.golden_visa ? tag('Golden Visa', 'sand') : ''}</div></div></div>
      <div class="actions">
        <div class="round-actions">
          ${phone ? `<a class="icon-btn" title="WhatsApp" target="_blank" href="https://wa.me/${esc(phone)}">${icon('msg')}</a><a class="icon-btn" title="Call" href="tel:${esc(c.phone)}">${icon('phone')}</a>` : ''}
          ${c.email ? `<a class="icon-btn" title="Email" href="mailto:${esc(c.email)}">${icon('mail')}</a>` : ''}
          <button class="icon-btn" title="Edit" data-act="edit">${icon('edit')}</button></div>
        <button class="btn brand" data-act="deal">${icon('plus', 'sm')} New deal</button></div></div>
    <div class="g12">
      <div class="s4" style="display:grid;gap:18px">
        <div class="card"><div class="card-head"><h3 class="card-title">Profile</h3></div><dl class="kv">
          <dt>Phone</dt><dd>${esc(c.phone || '—')}</dd><dt>Email</dt><dd>${esc(c.email || '—')}</dd><dt>Nationality</dt><dd>${esc(c.nationality || '—')}</dd>
          <dt>Source</dt><dd>${esc(c.source || '—')}</dd><dt>Agent</dt><dd>${esc(c.agent || 'Unassigned')}</dd>
          <dt>Created</dt><dd>${fmt(c.created_at)}</dd><dt>Last contact</dt><dd>${c.last_contacted_at ? rel(c.last_contacted_at) : '<span class="late">Never</span>'}</dd>
          <dt>Follow-up</dt><dd>${c.next_follow_up ? fmt(c.next_follow_up) : '—'}</dd></dl>
          <div class="divider"></div>
          <div class="card-sub" style="margin-bottom:10px">Requirements</div>
          <div class="stat-row"><div><div class="num" style="font-size:20px">${c.budget_max ? short(c.budget_max) : '—'}</div><small>Max budget</small></div>
            <div><div class="num" style="font-size:20px">${c.beds ? c.beds + ' BR' : '—'}</div><small>${esc(c.property_type || 'Any type')}</small></div></div>
          ${c.areas ? `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:14px">${c.areas.split(',').map((a) => tag(a.trim(), 'blue')).join('')}</div>` : ''}
          ${c.notes ? `<p class="small ink2" style="margin:14px 0 0">${esc(c.notes)}</p>` : ''}</div>
        <div class="card"><div class="card-head"><h3 class="card-title">Tasks</h3><button class="btn light sm" data-act="task">${icon('plus', 'sm')} Add</button></div>${taskRows(c.tasks, false)}</div>
      </div>
      <div class="s4 card"><div class="card-head"><h3 class="card-title">Activity</h3><button class="btn sm" data-act="log">${icon('plus', 'sm')} Log activity</button></div>${timeline(c.activities)}</div>
      <div class="s4" style="display:grid;gap:18px">
        <div class="card"><div class="card-head"><h3 class="card-title">Deals</h3><span class="tag">${c.deals.length}</span></div>
          ${c.deals.map((d) => `<a class="match" href="#/deals/${d.id}"><span class="lane-dot" style="background:${LANE[d.stage]}"></span><div class="grow"><div style="font-weight:500" class="ellipsis">${esc(d.title)}</div><div class="xs muted">${esc(d.service)} · ${esc(d.stage)}</div></div><b>${aed(d.value)}</b></a>`).join('') || '<div class="empty">No deals yet.</div>'}</div>
        <div class="card"><div class="card-head"><div><h3 class="card-title">Matching inventory</h3><div class="card-sub">Budget, area, type &amp; beds</div></div></div>
          ${matches.map((p) => `<a class="match" href="#/properties/${p.id}"><div ${photo(p, 'th')}></div><div class="grow"><div style="font-weight:500" class="ellipsis">${esc(p.title)}</div><div class="xs muted">${esc(p.community || '')} · ${aed(p.price)}</div></div><span class="score">${p.score}%</span></a>`).join('') || '<div class="empty">No strong matches right now.</div>'}</div>
      </div>
    </div></div>`;
  $('[data-act=edit]').onclick = () => openForm('contacts', c, () => ContactDetail(id));
  $('[data-act=deal]').onclick = () => openForm('deals', { contact_id: c.id, agent_id: c.agent_id, title: `${c.name} — ` }, (d) => (location.hash = '#/deals/' + d.id));
  $('[data-act=task]').onclick = () => openForm('tasks', { contact_id: c.id, agent_id: c.agent_id }, () => ContactDetail(id));
  $('[data-act=log]').onclick = () => openForm('activities', { agent_id: c.agent_id, _preset: { contact_id: c.id } }, () => ContactDetail(id));
  bindTasks(() => ContactDetail(id));
}

async function Pipeline() {
  const q = qs(); const svc = q.get('service') || ''; const showClosed = q.get('closed') === '1';
  const deals = await api('/deals' + (svc ? '?service=' + encodeURIComponent(svc) : ''));
  const staleDays = (d) => (Date.now() - toDate(d.stage_changed_at)) / 864e5;
  const open = deals.filter((d) => !['Won', 'Lost'].includes(d.stage));
  const prob = Object.fromEntries(META.stages.map((s) => [s.key, s.probability]));
  const stalled = open.filter((d) => staleDays(d) > 7).length;
  const HINT = { Agreement: 'MOU / Form F / tenancy contract signed', Transfer: 'DLD transfer, Ejari, Oqood or handover' };
  const link = (k, v) => { const p = qs(); v ? p.set(k, v) : p.delete(k); return '#/pipeline' + (p.toString() ? '?' + p : ''); };
  const lanes = STAGES().filter((s) => showClosed ? ['Won', 'Lost'].includes(s) : !['Won', 'Lost'].includes(s));
  const closedCount = deals.length - open.length;

  view.innerHTML = `<div class="fade-in">
    <div class="page-head"><div><h1>Pipeline</h1><div class="sub">Drag a card to move a deal between stages</div></div>
      <div class="actions"><select class="select-pill ${svc ? 'set' : ''}" id="svc">${opts(META.services, svc, 'All service lines')}</select>
        <button class="btn brand" data-act="new">${icon('plus', 'sm')} New deal</button></div></div>
    <div class="pipe-bar">
      <div class="stats">
        <div><span class="k">Open value</span><span class="v">${aed(open.reduce((a, d) => a + d.value, 0))}</span></div>
        <div><span class="k">Weighted</span><span class="v">${aed(open.reduce((a, d) => a + (d.value * prob[d.stage]) / 100, 0))}</span></div>
        <div><span class="k">Open deals</span><span class="v">${open.length}</span></div>
        <div><span class="k">Stalled &gt; 7d</span><span class="v ${stalled ? 'warn' : ''}">${stalled}</span></div>
      </div>
      <div class="seg"><a class="${showClosed ? '' : 'on'}" href="${link('closed', '')}">Active</a><a class="${showClosed ? 'on' : ''}" href="${link('closed', '1')}">Closed <span class="muted xs">${closedCount}</span></a></div>
    </div>
    <div class="kanban ${showClosed ? 'closed' : ''}">${lanes.map((s) => { const ds = deals.filter((d) => d.stage === s);
      return `<div class="lane" data-stage="${s}">
        <div class="lane-head" ${HINT[s] ? `title="${HINT[s]}"` : ''}><span class="lane-dot" style="background:${LANE[s]}"></span><b>${s}</b><span class="n">${ds.length}</span></div>
        <div class="lane-sum">${ds.length ? aed(ds.reduce((a, d) => a + d.value, 0)) : 'No deals'}</div>
        ${ds.map((d) => { const st = !['Won', 'Lost'].includes(s) && staleDays(d) > 7;
          return `<div class="deal" draggable="true" data-id="${d.id}">
          <div class="cover" style="background-image:url('${esc(dealPhoto(d))}')"><span class="svc">${esc(d.service)}</span></div>
          <div class="t">${esc(d.title.split(' — ')[0])}</div>
          <div class="v">${aed(d.value)}</div>
          <div class="foot"><span class="row grow" style="gap:7px;min-width:0">${d.client ? avatar(d.client, 'xs') : ''}<span class="ellipsis">${esc(d.client || 'No client')}</span></span>
            ${st ? `<span class="stall" title="No stage change for ${Math.floor(staleDays(d))} days">${icon('clock', 'sm')}${Math.floor(staleDays(d))}d</span>`
                 : `<span class="when">${d.expected_close ? fmt(d.expected_close, false) : ''}</span>`}</div></div>`; }).join('')}</div>`; }).join('')}</div></div>`;
  $('#svc').onchange = (e) => (location.hash = link('service', e.target.value));
  $('[data-act=new]').onclick = () => openForm('deals', { service: svc || undefined });
  $$('.deal').forEach((c) => {
    c.ondragstart = (e) => { e.dataTransfer.setData('id', c.dataset.id); c.classList.add('dragging'); };
    c.ondragend = () => c.classList.remove('dragging');
    c.onclick = () => (location.hash = '#/deals/' + c.dataset.id);
  });
  $$('.lane').forEach((lane) => {
    lane.ondragover = (e) => { e.preventDefault(); lane.classList.add('over'); };
    lane.ondragleave = () => lane.classList.remove('over');
    lane.ondrop = async (e) => {
      e.preventDefault(); lane.classList.remove('over');
      const id = e.dataTransfer.getData('id');
      if (deals.find((d) => String(d.id) === id)?.stage === lane.dataset.stage) return;
      if (await setStage(id, lane.dataset.stage)) Pipeline();
    };
  });
}

async function DealDetail(id) {
  const d = await api('/deals/' + id);
  const stages = STAGES(); const idx = stages.indexOf(d.stage);
  const comm = (d.value * (d.commission_pct || 0)) / 100;
  view.innerHTML = `<div class="fade-in">
    <a class="back" href="#/pipeline">${icon('left', 'sm')} Pipeline</a>
    <div class="page-head" data-photo="${STOCK(SVC_PHOTO[d.service] || 'sky1')}"><div><h1>${esc(d.title)}</h1><div class="row" style="gap:6px;margin-top:8px">${tag(d.service, 'blue')}${tag(d.stage)}<span class="small muted">${d.probability}% likely · in stage ${rel(d.stage_changed_at).replace(' ago', '')}</span></div></div>
      <div class="actions"><button class="btn light" data-act="edit">${icon('edit', 'sm')} Edit</button></div></div>
    <div class="stepper">${stages.map((s, i) => `<button data-stage="${s}" class="${s === d.stage ? 'on' : i < idx && d.stage !== 'Lost' ? 'past' : ''} ${s === 'Lost' ? 'lost' : ''}">
      <span class="k">${i < idx && d.stage !== 'Lost' ? icon('check', 'sm').replace('class="i sm"', 'class="i" style="width:11px;height:11px"') : i + 1}</span>${s}</button>`).join('')}</div>
    <div class="g12">
      <div class="s4" style="display:grid;gap:18px">
        <div class="card"><div class="card-sub">Deal value</div><div class="num" style="font-size:40px;margin:8px 0 18px"><span class="cur" style="font-size:16px;color:var(--ink-3);letter-spacing:0">AED</span> ${short(d.value)}</div>
          <div class="pastels">
            <div class="pastel sage" style="min-height:104px"><div class="head">Commission · ${d.commission_pct ?? 0}%</div><div class="foot"><span class="num" style="font-size:24px">${short(comm)}</span></div></div>
            <div class="pastel aqua" style="min-height:104px"><div class="head">Weighted</div><div class="foot"><span class="num" style="font-size:24px">${short((comm * d.probability) / 100)}</span></div></div></div>
          <div class="divider" style="margin:18px 0"></div>
          <dl class="kv"><dt>Client</dt><dd>${d.contact_id ? `<a class="link" href="#/contacts/${d.contact_id}">${esc(d.client)}</a>` : '—'}</dd>
            <dt>Property</dt><dd>${d.property_id ? `<a class="link" href="#/properties/${d.property_id}">${esc(d.property)}</a>` : '—'}</dd>
            <dt>Agent</dt><dd>${esc(d.agent || '—')}</dd><dt>Expected close</dt><dd>${fmt(d.expected_close, false)}</dd><dt>Created</dt><dd>${fmt(d.created_at)}</dd>
            ${d.lost_reason ? `<dt>Lost reason</dt><dd class="late">${esc(d.lost_reason)}</dd>` : ''}</dl>
          ${d.notes ? `<p class="small ink2" style="margin:14px 0 0">${esc(d.notes)}</p>` : ''}</div>
      </div>
      <div class="s5 card"><div class="card-head"><h3 class="card-title">Activity</h3><button class="btn sm" data-act="log">${icon('plus', 'sm')} Log activity</button></div>${timeline(d.activities)}</div>
      <div class="s3 card"><div class="card-head"><h3 class="card-title">Tasks</h3><button class="btn light sm" data-act="task">${icon('plus', 'sm')} Add</button></div>${taskRows(d.tasks, false)}</div>
    </div></div>`;
  $$('.stepper button').forEach((b) => (b.onclick = async () => { if (b.dataset.stage !== d.stage && (await setStage(id, b.dataset.stage))) DealDetail(id); }));
  $('[data-act=edit]').onclick = () => openForm('deals', d, () => DealDetail(id));
  $('[data-act=task]').onclick = () => openForm('tasks', { deal_id: d.id, contact_id: d.contact_id, agent_id: d.agent_id }, () => DealDetail(id));
  $('[data-act=log]').onclick = () => openForm('activities', { agent_id: d.agent_id, _preset: { deal_id: d.id, contact_id: d.contact_id } }, () => DealDetail(id));
  bindTasks(() => DealDetail(id));
}

const propCard = (p) => `<div class="prop-card" data-id="${p.id}">
  <div ${photo(p)}><div class="tags">${tag(p.listing_type === 'Offplan' ? 'Off-plan' : p.listing_type, 'glass')}${p.exclusive ? tag('Exclusive', 'glass') : ''}<span class="grow"></span>${tag(p.status, 'glass', true)}</div>${p.image_url ? '' : `<div style="height:100%;display:grid;place-items:center">${icon('building', 'lg')}</div>`}</div>
  <div class="body">
    <div class="price">${aed(p.price)}${p.listing_type === 'Rent' ? ' <small>/year</small>' : ''}</div>
    <div style="font-weight:500;margin-top:6px" class="ellipsis">${esc(p.title)}</div>
    <div class="small muted row" style="gap:4px;margin-top:2px">${icon('pin', 'sm')}<span class="ellipsis">${esc([p.community, p.developer].filter(Boolean).join(' · '))}</span></div>
    <div class="divider" style="margin:12px 0 0"></div>
    <div class="specs">${p.beds ? `<span>${icon('bed', 'sm')} ${p.beds} bd</span>` : ''}${p.baths ? `<span>${icon('bath', 'sm')} ${p.baths} ba</span>` : ''}${p.size_sqft ? `<span>${icon('area', 'sm')} ${Number(p.size_sqft).toLocaleString()} ft²</span>` : ''}${p.expected_yield ? `<span>${icon('trend', 'sm')} ${p.expected_yield}%</span>` : ''}${!p.beds && p.payment_plan ? `<span>${esc(p.payment_plan)}</span>` : ''}</div>
  </div></div>`;

async function Properties() {
  const lt = qs().get('listing_type') || '';
  const all = await api('/properties');
  const rows = lt ? all.filter((p) => p.listing_type === lt) : all;
  view.innerHTML = `<div class="fade-in">
    <div class="page-head"><div><h1>Inventory</h1><div class="sub">${rows.length} listings · direct access to 47+ developers</div></div>
      <div class="actions"><div class="seg">${['', ...META.listingTypes].map((t) => `<a class="${t === lt ? 'on' : ''}" href="#/properties${t ? '?listing_type=' + t : ''}">${t === 'Offplan' ? 'Off-plan' : t || 'All'} <span class="muted xs">${t ? all.filter((p) => p.listing_type === t).length : all.length}</span></a>`).join('')}</div>
      <button class="btn brand" data-act="new">${icon('plus', 'sm')} Add property</button></div></div>
    <div class="prop-grid">${rows.map(propCard).join('') || '<div class="empty">No listings.</div>'}</div></div>`;
  $$('.prop-card').forEach((el) => (el.onclick = () => (location.hash = '#/properties/' + el.dataset.id)));
  $('[data-act=new]').onclick = () => openForm('properties', { listing_type: lt || undefined });
}

async function PropertyDetail(id) {
  const [p, matches] = await Promise.all([api('/properties/' + id), api(`/properties/${id}/matches`)]);
  const gallery = [...new Set([p.image_url, ...(p.gallery || '').split(',')].map((x) => (x || '').trim()).filter(Boolean))];
  view.innerHTML = `<div class="fade-in">
    <a class="back" href="#/properties">${icon('left', 'sm')} Inventory</a>
    <div class="page-head"><div><h1>${esc(p.title)}</h1><div class="sub row" style="gap:4px">${icon('pin', 'sm')} ${esc([p.community, p.developer].filter(Boolean).join(' · '))}</div></div>
      <div class="actions">${p.url ? `<a class="btn light" target="_blank" href="${esc(p.url)}">${icon('globe', 'sm')} View on website</a>` : ''}<button class="btn light" data-act="edit">${icon('edit', 'sm')} Edit</button></div></div>
    <div class="g12">
      <div class="s8 prop-hero ${p.image_url ? '' : 'ph-empty'}" style="${p.image_url ? `background-image:url('${esc(p.image_url)}')` : ''}">
        <div class="row" style="gap:6px;width:100%">${tag(p.listing_type === 'Offplan' ? 'Off-plan' : p.listing_type, 'glass')}${p.exclusive ? tag('Exclusive', 'glass') : ''}${tag(p.status, 'glass', true)}
          <span class="grow"></span>${gallery.length > 1 ? `<div class="thumbs">${gallery.map((g, i) => `<button class="thumb ${i ? '' : 'on'}" data-src="${esc(g)}" style="background-image:url('${esc(g)}')"></button>`).join('')}</div>` : ''}</div></div>
      <div class="s4 card stretch">
        <div class="card-sub">${p.listing_type === 'Rent' ? 'Annual rent' : 'Asking price'}</div>
        <div class="num" style="font-size:38px;margin:8px 0 4px;color:var(--brand-ink)"><span style="font-size:16px;color:var(--ink-3);letter-spacing:0">AED</span> ${short(p.price)}</div>
        ${p.size_sqft && p.listing_type !== 'Rent' ? `<div class="small muted">${aed(p.price / p.size_sqft)} per ft²</div>` : ''}
        <div class="divider" style="margin:18px 0"></div>
        <div class="stat-row"><div><div class="num">${p.beds ?? '—'}</div><small>Beds</small></div><div><div class="num">${p.baths ?? '—'}</div><small>Baths</small></div>
          <div><div class="num">${p.size_sqft ? Number(p.size_sqft).toLocaleString() : '—'}</div><small>ft²</small></div>${p.expected_yield ? `<div><div class="num">${p.expected_yield}%</div><small>Yield</small></div>` : ''}</div>
        <div class="divider" style="margin:18px 0"></div>
        <dl class="kv"><dt>Category</dt><dd>${esc(p.category)} · ${esc(p.property_type || '')}</dd><dt>Developer</dt><dd>${esc(p.developer || '—')}</dd>
          <dt>Payment plan</dt><dd>${esc(p.payment_plan || '—')}</dd><dt>Handover</dt><dd>${esc(p.handover || '—')}</dd>
          <dt>Agent</dt><dd><div class="row" style="gap:8px">${p.agent ? avatar(p.agent, 'xs') : ''}${esc(p.agent || '—')}</div></dd></dl>
      </div>
      <div class="s6 card"><div class="card-head"><div><h3 class="card-title">Matching clients</h3><div class="card-sub">Who to call about this listing</div></div></div>
        ${matches.map((c) => `<a class="match" href="#/contacts/${c.id}">${avatar(c.name)}<div class="grow"><div style="font-weight:500">${esc(c.name)}</div><div class="xs muted">${esc(c.type)} · ${c.budget_max ? 'up to ' + aed(c.budget_max) : 'no budget'} · ${esc(c.agent || '')}</div></div>${tag(c.temperature, TONE[c.temperature], true)}<span class="score">${c.score}%</span></a>`).join('') || '<div class="empty">No matching clients yet.</div>'}</div>
      <div class="s6 card"><div class="card-head"><h3 class="card-title">Deals on this property</h3></div>
        ${p.deals.map((d) => `<a class="match" href="#/deals/${d.id}"><span class="lane-dot" style="background:${LANE[d.stage]}"></span><div class="grow"><div style="font-weight:500">${esc(d.title)}</div><div class="xs muted">${esc(d.stage)} · ${esc(d.agent || '')}</div></div><b>${aed(d.value)}</b></a>`).join('') || '<div class="empty">No deals yet.</div>'}</div>
    </div></div>`;
  $('[data-act=edit]').onclick = () => openForm('properties', p, () => PropertyDetail(id));
  $$('.thumb').forEach((t) => (t.onclick = () => {
    $('.prop-hero').style.backgroundImage = `url('${t.dataset.src}')`;
    $$('.thumb').forEach((x) => x.classList.toggle('on', x === t));
  }));
}

async function Tasks() {
  const tasks = await api('/tasks');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
  const day = (t) => toDate(t.due_at)?.toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
  const overdue = tasks.filter(isOverdue);
  const todays = tasks.filter((t) => !t.done && !isOverdue(t) && day(t) === today);
  const upcoming = tasks.filter((t) => !t.done && !isOverdue(t) && day(t) !== today);
  const done = tasks.filter((t) => t.done).slice(0, 12);
  const group = (title, list, color) => `<div class="group-title"><span class="lane-dot" style="background:${color}"></span>${title} <span class="n">${list.length}</span></div>${taskRows(list)}<div style="height:14px"></div>`;
  view.innerHTML = `<div class="fade-in">
    <div class="page-head"><div><h1>Tasks</h1><div class="sub">Follow-ups, viewings, paperwork and handovers</div></div>
      <div class="actions"><button class="btn brand" data-act="new">${icon('plus', 'sm')} New task</button></div></div>
    <div class="g12">
      <div class="s8 card">${group('Overdue', overdue, 'var(--red)')}${group('Today', todays, 'var(--brand-2)')}${group('Upcoming', upcoming, 'var(--ink-3)')}</div>
      <div class="s4" style="display:grid;gap:18px">
        <div class="pastels">
          <div class="pastel sand"><div class="head">${icon('clock', 'sm')} Overdue</div><div class="foot"><span class="num">${overdue.length}</span></div></div>
          <div class="pastel sage"><div class="head">${icon('check', 'sm')} Done</div><div class="foot"><span class="num">${tasks.filter((t) => t.done).length}</span></div></div>
        </div>
        <div class="card"><div class="card-head"><h3 class="card-title">Recently completed</h3></div>${taskRows(done)}</div>
      </div>
    </div></div>`;
  $('[data-act=new]').onclick = () => openForm('tasks');
  bindTasks(Tasks);
}

async function Team() {
  const d = await api('/dashboard');
  view.innerHTML = `<div class="fade-in">
    <section class="banner" style="background-image:url('/img/office.jpg')"><div>
      <div class="eyebrow">Winforth Luxury Real Estate</div><h1>Our team</h1>
      <div class="sub">Opera Grand (HQ) · Radisson Blu, Deira · Dubai Investment Park</div>
      <div class="avatars" style="margin-top:16px">${d.agents.map((a) => avatar(a.name)).join('')}</div></div></section>
    <div class="team-grid">${d.agents.map((a) => { const pct = a.monthly_target ? Math.min(100, (100 * a.commission_month) / a.monthly_target) : 0;
      return `<div class="card">
      <div class="row"><span class="ring">${avatar(a.name, 'lg')}</span><div class="grow"><div class="row" style="gap:8px"><span style="font-weight:600;font-size:16px">${esc(a.name)}</span>${a.id === ME.id ? tag('You', 'green') : ''}</div><div class="small muted">${esc(a.role)}</div></div></div>
      <div class="stat-row three" style="margin:22px 0 18px"><div><div class="num" style="font-size:22px">${short(a.pipeline)}</div><small>Pipeline</small></div>
        <div><div class="num" style="font-size:22px">${a.leads}</div><small>Leads</small></div><div><div class="num" style="font-size:22px;${a.overdue ? 'color:var(--red)' : ''}">${a.overdue}</div><small>Overdue</small></div></div>
      ${a.monthly_target ? `<div class="row between xs ink2"><span>Commission vs target</span><span>${aed(a.commission_month)} / ${short(a.monthly_target)}</span></div><div class="progress plain"><span style="width:${pct}%"></span></div>` : '<div class="xs muted">Management · no sales target</div>'}
      <div class="divider"></div><a class="link small row" style="gap:4px" href="#/contacts?agent_id=${a.id}">View their clients ${icon('arrow', 'sm')}</a></div>`; }).join('')}</div></div>`;
}

// ============================================================ shell & router
const NAV = [['', 'home', 'Dashboard'], ['briefing', 'spark', 'Briefing'], ['contacts', 'users', 'Clients'], ['pipeline', 'kanban', 'Pipeline'],
  ['properties', 'building', 'Inventory'], ['tasks', 'checksq', 'Tasks'], ['team', 'team', 'Team']];
function renderShell() {
  $('#nav').innerHTML = NAV.filter(([r]) => r !== 'briefing' || ME.is_owner)
    .map(([r, i, l]) => `<a href="#/${r}" data-route="${r}">${icon(i, 'sm')}<span class="lbl">${l}</span>${r === 'tasks' ? '<span class="count" id="overdue-badge" hidden></span>' : ''}</a>`).join('');
  $('#me').innerHTML = `${avatar(ME.name, '', ME.photo_url)}<div><b>${esc(ME.name)}</b><small>${esc(ME.role)}</small></div>${icon('down', 'sm')}`;
}
$('#me').onclick = (e) => {
  e.stopPropagation();
  const pop = $('#notif');
  if (pop.classList.contains('open') && pop.dataset.kind === 'me') return closeAll();
  closeAll();
  const r = $('#me').getBoundingClientRect(); pop.style.left = Math.max(12, r.right - Math.min(380, innerWidth - 24)) + 'px'; pop.style.top = r.bottom + 10 + 'px'; pop.dataset.kind = 'me';
  pop.innerHTML = `<div class="card-sub" style="margin-bottom:8px">Viewing as · demo profiles</div>
    ${META.team.map((t) => `<button class="me-opt ${t.id === ME.id ? 'on' : ''}" data-uid="${t.id}">${avatar(t.name, '', t.photo_url)}<div class="grow" style="text-align:left"><div style="font-weight:500">${esc(t.name)}</div><div class="xs muted">${esc(t.role)}</div></div>${t.is_owner ? tag('CEO', 'sand') : ''}${t.id === ME.id ? icon('check', 'sm') : ''}</button>`).join('')}
    <div class="xs muted" style="margin-top:10px">Profile switching is for demo only. Add real login before going live.</div>`;
  pop.classList.add('open');
  $$('.me-opt', pop).forEach((b) => (b.onclick = () => {
    localStorage.setItem('uid', b.dataset.uid); ME = META.team.find((t) => String(t.id) === b.dataset.uid);
    closeAll(); renderShell(); toast(`Viewing as ${ME.name}`);
    if (!ME.is_owner && location.hash.startsWith('#/briefing')) location.hash = '#/'; else render();
  }));
};
$('#open-search').innerHTML = icon('search');
$('#pal-ic').innerHTML = icon('search');
$('#open-notif').innerHTML = icon('bell');
$('#open-search').onclick = openPalette;
const paintThemeBtn = () => ($('#theme-toggle').innerHTML = icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon'));
$('#theme-toggle').onclick = () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.classList.add('theming');
  document.documentElement.dataset.theme = next; localStorage.setItem('theme', next); paintThemeBtn();
  setTimeout(() => document.documentElement.classList.remove('theming'), 400);
};
paintThemeBtn();
$('#open-notif').onclick = openNotif;

async function refreshBadge() {
  const t = await api('/tasks?done=0'); const n = t.filter(isOverdue).length;
  const b = $('#overdue-badge'); b.hidden = !n; b.textContent = n;
}
async function render() {
  const [path] = location.hash.replace(/^#\/?/, '').split('?');
  const [section, id] = path.split('/');
  const active = section === 'deals' ? 'pipeline' : section;
  $$('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.route === (active || '')));
  if (!view.innerHTML) view.innerHTML = '<div class="skeleton"></div>';
  try {
    if (!section) await Dashboard();
    else if (section === 'briefing') await Briefing();
    else if (section === 'contacts') await (id ? ContactDetail(id) : Contacts());
    else if (section === 'pipeline') await Pipeline();
    else if (section === 'deals') await DealDetail(id);
    else if (section === 'properties') await (id ? PropertyDetail(id) : Properties());
    else if (section === 'tasks') await Tasks();
    else if (section === 'team') await Team();
    else view.innerHTML = '<div class="empty">Page not found</div>';
    dressHead(section, id);
  } catch (e) { view.innerHTML = `<div class="card empty">Something went wrong: ${esc(e.message)}</div>`; }
  refreshBadge(); refreshNotifDot();
}

try {
  META = await api('/meta');
  if (!Array.isArray(META.people)) throw new Error('The server is running an older version of the CRM.');
  META.team.forEach((t) => t.photo_url && (PHOTO[t.name] = t.photo_url));
  META.people.forEach((p) => (PHOTO[p.name] = p.photo_url));
  ME = META.team.find((t) => String(t.id) === localStorage.getItem('uid')) || META.team.find((t) => t.is_owner) || META.team[0];
  renderShell();
} catch (e) {
  view.innerHTML = `<div class="locked"><div class="lock-ic">${icon('refresh', 'lg')}</div><h1>Please restart the server</h1>
    <p class="ink2">${esc(e.message)}<br>Stop it with <b>Ctrl + C</b> in the terminal, run <b>npm start</b>, then reload this page.</p></div>`;
  document.documentElement.classList.add('ready');
  throw e;
}
window.addEventListener('hashchange', () => { closeAll(); if ('speechSynthesis' in window) speechSynthesis.cancel(); render(); window.scrollTo(0, 0); });

// First paint: build the page, wait (briefly) for the font and the banner photo, then lift the boot screen.
const loaded = (src) => new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.src = src; });
const within = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);
await render();
const banner = view.querySelector('.page-head.photo, .hero-img, .brief-hero');
const bannerSrc = banner && getComputedStyle(banner).backgroundImage.match(/url\("?([^")]+)"?\)/g)?.pop()?.replace(/^url\("?|"?\)$/g, '');
await within(Promise.all([document.fonts.ready, bannerSrc ? loaded(bannerSrc) : null]), 1200);
document.documentElement.classList.add('ready');

// Then warm the cache with every banner and card photo so later page switches never show empty boxes.
const warm = [...new Set([...Object.values(PAGE_PHOTO), ...Object.values(SVC_PHOTO), 'int4', 'sky2', 'sky3', 'off3'].map(STOCK))];
(window.requestIdleCallback || setTimeout)(() => warm.forEach((src) => { new Image().src = src; }));
