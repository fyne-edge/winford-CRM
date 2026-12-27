// Winforth CRM — HTTP server (zero dependencies: node:http + node:sqlite)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, dirname, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { db, META, logEvent, stageProbability } from './db.js';
import { buildBriefing, answer, getMetrics, aed } from './briefing.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(__dirname, '..', 'public');
const PORT = Number(process.env.PORT) || 4300;
const API_KEY = process.env.WINFORTH_API_KEY || ''; // set to protect /api/inbound/* webhooks

// ---- Schema whitelist for generic CRUD (prevents SQL injection via column names) ----
const TABLES = {
  contacts: ['name', 'phone', 'email', 'nationality', 'type', 'source', 'status', 'temperature', 'budget_min', 'budget_max',
    'areas', 'property_type', 'beds', 'golden_visa', 'notes', 'photo_url', 'agent_id', 'last_contacted_at', 'next_follow_up'],
  properties: ['title', 'listing_type', 'category', 'property_type', 'developer', 'community', 'beds', 'baths', 'size_sqft',
    'price', 'status', 'exclusive', 'payment_plan', 'handover', 'expected_yield', 'url', 'image_url', 'gallery', 'owner_id', 'agent_id'],
  deals: ['title', 'service', 'stage', 'contact_id', 'property_id', 'agent_id', 'value', 'commission_pct', 'expected_close',
    'lost_reason', 'notes'],
  tasks: ['title', 'due_at', 'done', 'priority', 'contact_id', 'deal_id', 'agent_id'],
  activities: ['type', 'summary', 'contact_id', 'deal_id', 'agent_id'],
  team: ['name', 'role', 'email', 'phone', 'office', 'photo_url', 'active', 'monthly_target'],
};
const LIST_SQL = {
  contacts: `SELECT c.*, t.name agent, t.photo_url agent_photo,
      (SELECT COUNT(*) FROM deals d WHERE d.contact_id=c.id AND d.stage NOT IN ('Won','Lost')) open_deals
    FROM contacts c LEFT JOIN team t ON t.id=c.agent_id`,
  properties: `SELECT p.*, t.name agent FROM properties p LEFT JOIN team t ON t.id=p.agent_id`,
  deals: `SELECT d.*, c.name client, p.title property, p.image_url property_image, t.name agent FROM deals d
    LEFT JOIN contacts c ON c.id=d.contact_id LEFT JOIN properties p ON p.id=d.property_id LEFT JOIN team t ON t.id=d.agent_id`,
  tasks: `SELECT k.*, t.name agent, c.name client, d.title deal FROM tasks k LEFT JOIN team t ON t.id=k.agent_id
    LEFT JOIN contacts c ON c.id=k.contact_id LEFT JOIN deals d ON d.id=k.deal_id`,
  activities: `SELECT a.*, t.name agent, c.name client FROM activities a LEFT JOIN team t ON t.id=a.agent_id
    LEFT JOIN contacts c ON c.id=a.contact_id`,
  team: `SELECT * FROM team`,
};
const ORDER = { contacts: 'c.created_at DESC', properties: 'p.created_at DESC', deals: 'd.updated_at DESC',
  tasks: 'k.done, k.due_at', activities: 'a.created_at DESC', team: 'is_owner DESC, id' };
const ALIAS = { contacts: 'c', properties: 'p', deals: 'd', tasks: 'k', activities: 'a', team: 'team' };

const clean = (table, body) => {
  const out = {};
  for (const k of TABLES[table]) if (k in body && body[k] !== undefined) out[k] = body[k] === '' ? null : body[k];
  for (const k of Object.keys(out)) if (typeof out[k] === 'boolean') out[k] = out[k] ? 1 : 0;
  return out;
};
const getOne = (table, id) => db.prepare(`${LIST_SQL[table]} WHERE ${ALIAS[table]}.id = ?`).get(id);

function insert(table, body) {
  const row = clean(table, body);
  if (table === 'deals') {
    if (row.commission_pct == null && row.service) row.commission_pct = META.defaultCommission[row.service] ?? 2;
    if (['Won', 'Lost'].includes(row.stage)) row.closed_at = new Date().toISOString().replace('T', ' ').slice(0, 19);
  }
  if (table === 'contacts' && row.agent_id == null) row.agent_id = nextAgent();
  const keys = Object.keys(row);
  if (!keys.length) throw httpError(400, 'No valid fields');
  const id = db.prepare(`INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`)
    .run(...keys.map((k) => row[k])).lastInsertRowid;
  const rec = getOne(table, id);
  if (table === 'contacts') logEvent('lead.created', 'contact', id, `New ${rec.type?.toLowerCase() || 'lead'} ${rec.name} (${rec.source || 'manual'}) → ${rec.agent || 'unassigned'}.`, rec.temperature === 'Hot' ? 2 : 1);
  if (table === 'deals') logEvent('deal.created', 'deal', id, `New ${rec.service} deal: ${rec.title} (${aed(rec.value)}).`, rec.value >= 5e6 ? 2 : 1);
  if (table === 'activities' && rec.contact_id) db.prepare("UPDATE contacts SET last_contacted_at=datetime('now'), status=CASE WHEN status='New' THEN 'Contacted' ELSE status END WHERE id=?").run(rec.contact_id);
  return rec;
}

function update(table, id, body) {
  const before = getOne(table, id);
  if (!before) throw httpError(404, 'Not found');
  const row = clean(table, body);
  if (table === 'deals') {
    row.updated_at = now();
    if (row.stage && row.stage !== before.stage) {
      row.stage_changed_at = now();
      row.closed_at = ['Won', 'Lost'].includes(row.stage) ? now() : null;
    }
  }
  if (table === 'tasks' && 'done' in row) row.completed_at = row.done ? now() : null;
  const keys = Object.keys(row);
  if (keys.length) db.prepare(`UPDATE ${table} SET ${keys.map((k) => `${k}=?`).join(',')} WHERE id=?`).run(...keys.map((k) => row[k]), id);
  const after = getOne(table, id);
  if (table === 'deals' && row.stage && row.stage !== before.stage) {
    const imp = row.stage === 'Won' ? 3 : row.stage === 'Lost' ? 2 : after.value >= 5e6 ? 2 : 1;
    const verb = row.stage === 'Won' ? '🎉 WON' : row.stage === 'Lost' ? 'LOST' : `moved ${before.stage} → ${row.stage}`;
    logEvent('deal.stage', 'deal', id, `${after.title} ${verb} (${aed(after.value)}, ${after.agent}).`, imp);
    db.prepare('INSERT INTO activities (type, summary, contact_id, deal_id, agent_id) VALUES (?,?,?,?,?)')
      .run('Note', `Stage changed: ${before.stage} → ${row.stage}`, after.contact_id, id, after.agent_id);
  }
  if (table === 'tasks' && row.done && !before.done) logEvent('task.done', 'task', id, `${after.agent} completed: ${after.title}.`, 1);
  return after;
}

const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
function nextAgent() { // round-robin among active client-facing agents with a target
  const r = db.prepare(`SELECT t.id FROM team t WHERE active=1 AND monthly_target > 0 ORDER BY
    (SELECT COUNT(*) FROM contacts c WHERE c.agent_id=t.id AND c.created_at >= datetime('now','-30 days')), id LIMIT 1`).get();
  return r?.id ?? null;
}
const httpError = (status, message) => Object.assign(new Error(message), { status });

// ---- Matching: which properties fit a contact, which contacts fit a property ----
function matchesForContact(c) {
  const lt = c.type === 'Tenant' ? ['Rent'] : ['Sale', 'Offplan'];
  const rows = db.prepare(`SELECT * FROM properties WHERE status IN ('Available','Reserved') AND listing_type IN (${lt.map(() => '?').join(',')})`).all(...lt);
  return rows.map((p) => ({ ...p, score: score(c, p) })).filter((p) => p.score >= 40).sort((a, b) => b.score - a.score).slice(0, 8);
}
function matchesForProperty(p) {
  const types = p.listing_type === 'Rent' ? ['Tenant'] : ['Buyer', 'Investor', 'Corporate'];
  const rows = db.prepare(`SELECT c.*, t.name agent FROM contacts c LEFT JOIN team t ON t.id=c.agent_id WHERE status NOT IN ('Lost') AND type IN (${types.map(() => '?').join(',')})`).all(...types);
  return rows.map((c) => ({ ...c, score: score(c, p) })).filter((c) => c.score >= 40).sort((a, b) => b.score - a.score).slice(0, 8);
}
function score(c, p) {
  let s = 0;
  if (c.budget_max && p.price) {
    if (p.price <= c.budget_max * 1.05 && p.price >= (c.budget_min || 0) * 0.85) s += 45;
    else if (p.price <= c.budget_max * 1.2) s += 15;
  } else s += 15;
  const areas = (c.areas || '').toLowerCase();
  if (p.community && areas.includes(p.community.toLowerCase())) s += 30;
  if (c.property_type && p.property_type === c.property_type) s += 15;
  if (c.beds && p.beds && Math.abs(c.beds - p.beds) <= 1) s += 10;
  if (c.property_type && p.property_type && c.property_type !== p.property_type) s -= 30; // villa buyer ≠ office
  return Math.max(0, Math.min(100, s));
}

function dashboard() {
  const m = getMetrics();
  const byStage = db.prepare(`SELECT stage, COUNT(*) n, COALESCE(SUM(value),0) value FROM deals GROUP BY stage`).all();
  const bySource = db.prepare(`SELECT source, COUNT(*) n,
      SUM(CASE WHEN status='Client' THEN 1 ELSE 0 END) converted FROM contacts GROUP BY source ORDER BY n DESC`).all();
  const byService = db.prepare(`SELECT service, COUNT(*) n, COALESCE(SUM(value),0) value FROM deals WHERE stage NOT IN ('Lost') GROUP BY service ORDER BY value DESC`).all();
  const agents = db.prepare(`SELECT t.id, t.name, t.role, t.monthly_target,
      (SELECT COALESCE(SUM(value),0) FROM deals d WHERE d.agent_id=t.id AND d.stage NOT IN ('Won','Lost')) pipeline,
      (SELECT COALESCE(SUM(value*commission_pct/100),0) FROM deals d WHERE d.agent_id=t.id AND d.stage='Won' AND d.closed_at >= datetime('now','start of month')) commission_month,
      (SELECT COUNT(*) FROM contacts c WHERE c.agent_id=t.id) leads,
      (SELECT COUNT(*) FROM tasks k WHERE k.agent_id=t.id AND k.done=0 AND k.due_at < datetime('now')) overdue
    FROM team t WHERE active=1 ORDER BY pipeline DESC`).all();
  const events = db.prepare('SELECT * FROM events ORDER BY created_at DESC, id DESC LIMIT 15').all();
  const hot = db.prepare(`${LIST_SQL.contacts} WHERE c.temperature='Hot' AND c.status NOT IN ('Lost','Client') ORDER BY c.next_follow_up`).all();
  const leadsByDay = db.prepare(`WITH RECURSIVE d(n) AS (SELECT 0 UNION ALL SELECT n+1 FROM d WHERE n<13)
    SELECT date('now','+4 hours', '-' || n || ' days') day,
      (SELECT COUNT(*) FROM contacts c WHERE date(c.created_at,'+4 hours') = date('now','+4 hours','-' || n || ' days')) n
    FROM d ORDER BY day`).all();
  const attention = db.prepare(`${LIST_SQL.tasks} WHERE k.done=0 AND k.due_at < datetime('now') ORDER BY k.due_at LIMIT 6`).all();
  const listings = db.prepare(`${LIST_SQL.properties} WHERE p.status IN ('Available','Reserved') ORDER BY p.exclusive DESC, p.price DESC LIMIT 6`).all();
  const byStatus = db.prepare(`SELECT status, COUNT(*) n FROM contacts GROUP BY status`).all();
  const target = db.prepare('SELECT COALESCE(SUM(monthly_target),0) t FROM team WHERE active=1').get().t;
  return { metrics: { ...m, monthlyTarget: target }, byStage, bySource, byService, agents, events, hot, leadsByDay, attention, listings, byStatus };
}

// ---- Router ----
const routes = [];
const route = (method, pattern, handler) => routes.push({ method, re: new RegExp(`^${pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`), handler });

route('GET', '/api/meta', () => ({ ...META,
  team: db.prepare('SELECT id, name, role, office, photo_url, is_owner FROM team WHERE active=1 ORDER BY is_owner DESC, id').all(),
  people: db.prepare("SELECT name, photo_url FROM contacts WHERE photo_url IS NOT NULL AND photo_url <> ''").all() }));
route('GET', '/api/dashboard', () => dashboard());
// The owner briefing (and the future voice manager) is for the CEO only.
// NOTE: x-user-id is a demo identity switch, not authentication — replace with real login before going live.
const requireOwner = (req) => {
  const u = db.prepare('SELECT is_owner FROM team WHERE id = ?').get(Number(req.headers['x-user-id']) || 0);
  if (!u?.is_owner) throw httpError(403, 'The owner briefing is available to the CEO only.');
};
route('GET', '/api/briefing', (_, __, req) => { requireOwner(req); return buildBriefing(); });
route('GET', '/api/assistant/ask', (_, q, req) => { requireOwner(req); return { question: q.get('q'), answer: answer(q.get('q')) }; });
route('GET', '/api/events', (_, q) => db.prepare('SELECT * FROM events WHERE created_at > ? AND importance >= ? ORDER BY created_at, id')
  .all(q.get('since') || '1970-01-01', Number(q.get('min_importance') || 1)));
route('GET', '/api/search', (_, q) => {
  const term = `%${(q.get('q') || '').trim()}%`;
  return {
    contacts: db.prepare('SELECT id, name, type, phone, photo_url FROM contacts WHERE name LIKE ? OR phone LIKE ? OR email LIKE ? LIMIT 8').all(term, term, term),
    properties: db.prepare('SELECT id, title, community, price, image_url FROM properties WHERE title LIKE ? OR community LIKE ? OR developer LIKE ? LIMIT 8').all(term, term, term),
    deals: db.prepare('SELECT id, title, stage, value FROM deals WHERE title LIKE ? LIMIT 8').all(term),
  };
});

// Inbound lead webhook — for website form, WhatsApp Business, Property Finder / Bayut lead emails, Meta Lead Ads.
route('POST', '/api/inbound/lead', (b, _q, req) => {
  if (API_KEY && req.headers['x-api-key'] !== API_KEY) throw httpError(401, 'Invalid API key');
  if (!b.name && !b.phone && !b.email) throw httpError(400, 'name, phone or email required');
  const dupe = db.prepare('SELECT id FROM contacts WHERE (phone IS NOT NULL AND phone = ?) OR (email IS NOT NULL AND lower(email) = lower(?)) LIMIT 1').get(b.phone || '', b.email || '');
  if (dupe) {
    db.prepare('INSERT INTO activities (type, summary, contact_id) VALUES (?,?,?)').run('Note', `Repeat inquiry via ${b.source || 'inbound'}: ${b.message || ''}`, dupe.id);
    logEvent('lead.repeat', 'contact', dupe.id, `Repeat inquiry from existing contact #${dupe.id} via ${b.source || 'inbound'}.`, 2);
    return { status: 'existing', contact: getOne('contacts', dupe.id) };
  }
  const c = insert('contacts', { name: b.name || b.phone || b.email, phone: b.phone, email: b.email, source: b.source || 'Website Inquiry',
    type: b.type || 'Buyer', temperature: 'Warm', status: 'New', budget_max: b.budget, areas: b.area, notes: b.message });
  insert('tasks', { title: `Respond to new ${c.source} lead: ${c.name} (within 15 min)`, priority: 'High',
    due_at: new Date(Date.now() + 15 * 60e3).toISOString().replace('T', ' ').slice(0, 19), contact_id: c.id, agent_id: c.agent_id });
  return { status: 'created', contact: c };
});

route('GET', '/api/contacts/:id/matches', (_, __, ___, p) => matchesForContact(getOne('contacts', p.id) || {}));
route('GET', '/api/properties/:id/matches', (_, __, ___, p) => matchesForProperty(getOne('properties', p.id) || {}));

for (const t of Object.keys(TABLES)) {
  route('GET', `/api/${t}`, (_, q) => {
    const where = []; const args = [];
    for (const [k, v] of q) if (TABLES[t].includes(k) && v !== '') { where.push(`${ALIAS[t]}.${k} = ?`); args.push(v); }
    return db.prepare(`${LIST_SQL[t]} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${ORDER[t]}`).all(...args);
  });
  route('GET', `/api/${t}/:id`, (_, __, ___, p) => {
    const rec = getOne(t, p.id);
    if (!rec) throw httpError(404, 'Not found');
    if (t === 'contacts' || t === 'deals') {
      const fk = t === 'contacts' ? 'contact_id' : 'deal_id';
      rec.activities = db.prepare(`${LIST_SQL.activities} WHERE a.${fk}=? ORDER BY a.created_at DESC`).all(p.id);
      rec.tasks = db.prepare(`${LIST_SQL.tasks} WHERE k.${fk}=? ORDER BY k.done, k.due_at`).all(p.id);
      if (t === 'contacts') rec.deals = db.prepare(`${LIST_SQL.deals} WHERE d.contact_id=?`).all(p.id);
      if (t === 'deals') rec.probability = stageProbability(rec.stage);
    }
    if (t === 'properties') rec.deals = db.prepare(`${LIST_SQL.deals} WHERE d.property_id=?`).all(p.id);
    return rec;
  });
  route('POST', `/api/${t}`, (b) => insert(t, b));
  route('PUT', `/api/${t}/:id`, (b, _q, _r, p) => update(t, p.id, b));
  route('DELETE', `/api/${t}/:id`, (_, __, ___, p) => { db.prepare(`DELETE FROM ${t} WHERE id=?`).run(p.id); return { ok: true }; });
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.json': 'application/json' };
// Photos and fonts never change in place, so browsers may keep them for a week.
// HTML, CSS and JS are revalidated on every load (cheap 304s) so edits show up immediately.
const LONG_CACHE = new Set(['.png', '.jpg', '.jpeg', '.webp', '.ico', '.woff2', '.svg']);

export async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) {
      const r = routes.find((r) => r.method === req.method && r.re.test(url.pathname));
      if (!r) throw httpError(404, 'No such endpoint');
      let body = {};
      if (['POST', 'PUT'].includes(req.method)) {
        let raw = ''; for await (const chunk of req) raw += chunk;
        // Vercel may have already read the body into req.body
        body = raw ? JSON.parse(raw) : (req.body && typeof req.body === 'object' ? req.body : {});
      }
      const out = await r.handler(body, url.searchParams, req, url.pathname.match(r.re).groups || {});
      res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
      return res.end(JSON.stringify(out));
    }
    const file = normalize(join(PUBLIC, url.pathname === '/' ? 'index.html' : url.pathname));
    if (!file.startsWith(PUBLIC)) throw httpError(403, 'Forbidden');
    let target = file, info = await stat(file).catch(() => null);
    if (!info || !info.isFile()) { target = join(PUBLIC, 'index.html'); info = await stat(target); }
    const ext = extname(target);
    const etag = `"${info.size.toString(36)}-${Math.floor(info.mtimeMs).toString(36)}"`;
    const headers = { 'content-type': MIME[ext] || 'application/octet-stream', etag,
      'cache-control': LONG_CACHE.has(ext) ? 'public, max-age=604800' : 'no-cache' };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
    res.writeHead(200, headers);
    res.end(await readFile(target));
  } catch (e) {
    res.writeHead(e.status || 500, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: e.message }));
    if (!e.status) console.error(e);
  }
}

// Run a local server only when started directly (`npm start`); on Vercel, api/index.js imports handle().
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createServer(handle).listen(PORT, () => console.log(`\n  Winforth CRM running → http://localhost:${PORT}\n`));
}
