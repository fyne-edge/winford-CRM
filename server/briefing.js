// Owner Briefing engine — the data layer for the future "Jarvis" voice manager.
// Produces both structured JSON (for screens / LLM tool calls) and a spoken script.
import { db, META } from './db.js';

const TZ = "'+4 hours'"; // Dubai (UTC+4) for "today" calculations
const OPEN = "stage NOT IN ('Won','Lost')";

export function aed(n, spoken = false) {
  n = Number(n) || 0;
  let s;
  if (n >= 1e9) s = (n / 1e9).toFixed(2).replace(/\.?0+$/, '') + (spoken ? ' billion' : 'B');
  else if (n >= 1e6) s = (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + (spoken ? ' million' : 'M');
  else if (n >= 1e3) s = Math.round(n / 1e3) + (spoken ? ' thousand' : 'K');
  else s = String(Math.round(n));
  return spoken ? `${s} dirhams` : `AED ${s}`;
}
const commission = (d) => (Number(d.value) || 0) * (Number(d.commission_pct) || 0) / 100;
const dubaiTime = (s) => new Date(s.replace(' ', 'T') + 'Z').toLocaleTimeString('en-GB', { timeZone: 'Asia/Dubai', hour: '2-digit', minute: '2-digit' });
const dubaiDay = (s) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const plural = (n, w, p = w + 's') => `${n} ${n === 1 ? w : p}`;
const all = (sql, ...a) => db.prepare(sql).all(...a);
const one = (sql, ...a) => db.prepare(sql).get(...a);
const listJoin = (arr) => arr.length <= 1 ? arr.join('') : arr.slice(0, -1).join(', ') + ' and ' + arr.at(-1);

export function getMetrics() {
  const probs = Object.fromEntries(META.stages.map((s) => [s.key, s.probability]));
  const open = all(`SELECT * FROM deals WHERE ${OPEN}`);
  const pipeline = open.reduce((s, d) => s + d.value, 0);
  const weighted = open.reduce((s, d) => s + d.value * probs[d.stage] / 100, 0);
  const expectedCommission = open.reduce((s, d) => s + commission(d) * probs[d.stage] / 100, 0);
  const wonMonth = all(`SELECT * FROM deals WHERE stage='Won' AND strftime('%Y-%m', closed_at, ${TZ}) = strftime('%Y-%m','now',${TZ})`);
  const leadsToday = one(`SELECT COUNT(*) n FROM contacts WHERE date(created_at, ${TZ}) = date('now', ${TZ})`).n;
  const leads7 = one(`SELECT COUNT(*) n FROM contacts WHERE created_at >= datetime('now','-7 days')`).n;
  const overdue = one(`SELECT COUNT(*) n FROM tasks WHERE done=0 AND due_at < datetime('now')`).n;
  const won90 = one(`SELECT COUNT(*) n FROM deals WHERE stage='Won' AND closed_at >= datetime('now','-90 days')`).n;
  const lost90 = one(`SELECT COUNT(*) n FROM deals WHERE stage='Lost' AND closed_at >= datetime('now','-90 days')`).n;
  return {
    openDeals: open.length, pipeline, weighted, expectedCommission,
    wonMonthValue: wonMonth.reduce((s, d) => s + d.value, 0),
    wonMonthCommission: wonMonth.reduce((s, d) => s + commission(d), 0),
    wonMonthCount: wonMonth.length, leadsToday, leads7, overdueTasks: overdue,
    winRate: won90 + lost90 ? Math.round(100 * won90 / (won90 + lost90)) : null,
  };
}

export function buildBriefing({ ownerName = 'Shelina' } = {}) {
  const m = getMetrics();
  const hour = (new Date().getUTCHours() + 4) % 24;
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const newLeads = all(`SELECT c.*, t.name agent FROM contacts c LEFT JOIN team t ON t.id=c.agent_id
    WHERE c.created_at >= datetime('now','-24 hours') ORDER BY c.created_at DESC`);
  const uncontacted = all(`SELECT c.*, t.name agent FROM contacts c LEFT JOIN team t ON t.id=c.agent_id
    WHERE c.status='New' AND c.last_contacted_at IS NULL AND c.created_at < datetime('now','-1 hour')`);
  const closing = all(`SELECT d.*, c.name client, t.name agent FROM deals d LEFT JOIN contacts c ON c.id=d.contact_id
    LEFT JOIN team t ON t.id=d.agent_id WHERE d.${OPEN} AND d.expected_close <= date('now','+7 days')
    ORDER BY d.expected_close`);
  const stale = all(`SELECT d.*, c.name client, t.name agent,
    CAST(julianday('now') - julianday(d.stage_changed_at) AS INTEGER) days
    FROM deals d LEFT JOIN contacts c ON c.id=d.contact_id LEFT JOIN team t ON t.id=d.agent_id
    WHERE d.${OPEN} AND d.stage_changed_at < datetime('now','-7 days') ORDER BY d.value DESC`);
  const overdue = all(`SELECT k.*, t.name agent, c.name client FROM tasks k LEFT JOIN team t ON t.id=k.agent_id
    LEFT JOIN contacts c ON c.id=k.contact_id WHERE k.done=0 AND k.due_at < datetime('now') ORDER BY k.due_at`);
  const today = all(`SELECT k.*, t.name agent, c.name client FROM tasks k LEFT JOIN team t ON t.id=k.agent_id
    LEFT JOIN contacts c ON c.id=k.contact_id WHERE k.done=0 AND date(k.due_at, ${TZ}) = date('now', ${TZ})
    AND k.due_at >= datetime('now') ORDER BY k.due_at`);
  const bigMoves = all(`SELECT * FROM events WHERE importance >= 2 AND created_at >= datetime('now','-48 hours')
    ORDER BY created_at DESC LIMIT 6`);
  const team = all(`SELECT t.id, t.name, t.role,
      (SELECT COALESCE(SUM(value),0) FROM deals d WHERE d.agent_id=t.id AND d.${OPEN}) pipeline,
      (SELECT COUNT(*) FROM deals d WHERE d.agent_id=t.id AND d.stage='Won' AND d.closed_at >= datetime('now','-30 days')) won30,
      (SELECT COUNT(*) FROM tasks k WHERE k.agent_id=t.id AND k.done=0 AND k.due_at < datetime('now')) overdue
    FROM team t WHERE t.active=1 ORDER BY pipeline DESC`);

  const sections = [];
  const sec = (id, title, items, empty) => sections.push({ id, title, items, empty });

  sec('money', 'Money', [
    { text: `Open pipeline ${aed(m.pipeline)} across ${plural(m.openDeals, 'deal')}; weighted ${aed(m.weighted)}.` },
    { text: `Expected commission from pipeline: ${aed(m.expectedCommission)}.` },
    { text: `Closed this month: ${aed(m.wonMonthValue)} (${plural(m.wonMonthCount, 'deal')}), commission ${aed(m.wonMonthCommission)}.` },
  ]);
  sec('leads', 'New leads (24h)', newLeads.map((c) => ({
    text: `${c.name} — ${c.type}, ${c.source}${c.budget_max ? `, up to ${aed(c.budget_max)}` : ''}${c.areas ? `, ${c.areas}` : ''} → ${c.agent || 'UNASSIGNED'}`,
    link: `#/contacts/${c.id}`, severity: c.temperature === 'Hot' ? 'high' : 'normal',
  })), 'No new leads in the last 24 hours.');
  sec('attention', 'Needs your attention', [
    ...uncontacted.map((c) => ({ text: `${c.name} has not been contacted yet (${c.source}, assigned to ${c.agent || 'nobody'}).`, link: `#/contacts/${c.id}`, severity: 'high' })),
    ...stale.slice(0, 5).map((d) => ({ text: `${d.title} stuck in ${d.stage} for ${d.days} days (${aed(d.value)}, ${d.agent}).`, link: `#/deals/${d.id}`, severity: 'medium' })),
    ...overdue.slice(0, 6).map((k) => ({ text: `Overdue: ${k.title} — ${k.agent}`, link: k.contact_id ? `#/contacts/${k.contact_id}` : '#/tasks', severity: 'medium' })),
  ], 'Nothing is slipping. 👌');
  sec('closing', 'Closing in the next 7 days', closing.map((d) => ({
    text: `${d.title} — ${d.stage}, ${aed(d.value)}, due ${dubaiDay(d.expected_close)} (${d.agent})`, link: `#/deals/${d.id}`,
  })), 'No deals scheduled to close this week.');
  sec('today', "Today's agenda", today.map((k) => ({
    text: `${dubaiTime(k.due_at)} — ${k.title} (${k.agent})`, link: k.contact_id ? `#/contacts/${k.contact_id}` : '#/tasks',
  })), 'No remaining tasks today.');
  sec('moves', 'Big moves (48h)', bigMoves.map((e) => ({ text: e.message })), 'Quiet 48 hours.');
  sec('team', 'Team', team.filter((t) => t.pipeline || t.overdue || t.won30).map((t) => ({
    text: `${t.name}: ${aed(t.pipeline)} open, ${t.won30} won (30d)${t.overdue ? `, ${t.overdue} overdue` : ''}`,
    severity: t.overdue >= 2 ? 'medium' : 'normal',
  })));

  // --- Spoken script (what Jarvis will say) ---
  const say = [];
  say.push(`${greeting}, ${ownerName}. Here is your Winforth briefing.`);
  say.push(`You have ${aed(m.pipeline, true)} in open pipeline across ${plural(m.openDeals, 'deal')}, with about ${aed(m.expectedCommission, true)} in expected commission.`);
  if (m.wonMonthCount) say.push(`This month you've closed ${plural(m.wonMonthCount, 'deal')} worth ${aed(m.wonMonthValue, true)}.`);
  if (newLeads.length) {
    const hot = newLeads.filter((c) => c.temperature === 'Hot');
    const srcs = [...new Set(newLeads.map((c) => c.source))];
    say.push(`${plural(newLeads.length, 'new lead')} came in over the last day, from ${listJoin(srcs)}${hot.length ? `; ${hot.length} ${hot.length === 1 ? 'is' : 'are'} hot` : ''}.`);
  } else say.push('No new leads came in over the last day.');
  if (uncontacted.length) say.push(`Heads up: ${listJoin(uncontacted.map((c) => c.name))} ${uncontacted.length === 1 ? 'has' : 'have'} not been contacted yet.`);
  if (closing.length) say.push(`${plural(closing.length, 'deal')} ${closing.length === 1 ? 'is' : 'are'} due to close this week, led by ${closing.sort((a, b) => b.value - a.value)[0].title.split(' — ')[0]} at ${aed(closing[0].value, true)}.`);
  if (stale.length) say.push(`${plural(stale.length, 'deal')} ${stale.length === 1 ? 'has' : 'have'} stalled for over a week, the largest being ${stale[0].title} with ${stale[0].agent}.`);
  if (overdue.length) {
    const byAgent = {};
    overdue.forEach((k) => (byAgent[k.agent] = (byAgent[k.agent] || 0) + 1));
    say.push(`There ${overdue.length === 1 ? 'is one overdue task' : `are ${overdue.length} overdue tasks`}: ${listJoin(Object.entries(byAgent).map(([a, n]) => `${n} with ${a}`))}.`);
  }
  if (today.length) say.push(`You have ${plural(today.length, 'item')} left on today's agenda.`);
  say.push('That is all for now.');

  return {
    generated_at: new Date().toISOString(), greeting, metrics: m, sections,
    headline: `${aed(m.pipeline)} pipeline · ${newLeads.length} new leads · ${closing.length} closing this week · ${overdue.length} overdue`,
    speech: say.join(' ').replace(/\.\./g, '.'),
  };
}

// ---------------------------------------------------------------------------
// Lightweight Q&A — a rule-based stand-in for the future LLM-powered Jarvis.
// Jarvis v2 should replace this with Claude + tool calls over the same REST API.
// ---------------------------------------------------------------------------
export function answer(q) {
  const s = (q || '').toLowerCase();
  const b = buildBriefing();
  const pick = (id) => b.sections.find((x) => x.id === id);
  const read = (id) => { const x = pick(id); return x.items.length ? x.items.map((i) => i.text).join(' ') : x.empty; };

  if (/brief|summary|update|what('s| is) (new|happening)|everything/.test(s)) return b.speech;
  if (/pipeline|money|revenue|commission|how much/.test(s)) return read('money');
  if (/lead/.test(s)) return read('leads');
  if (/clos/.test(s)) return read('closing');
  if (/overdue|late|slipping|attention|problem|stuck|stale/.test(s)) return read('attention');
  if (/today|agenda|schedule/.test(s)) return read('today');
  if (/team|agent|who/.test(s)) return read('team');

  // "tell me about <client>"
  const words = s.replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
  for (const w of words) {
    const c = one('SELECT c.*, t.name agent FROM contacts c LEFT JOIN team t ON t.id=c.agent_id WHERE lower(c.name) LIKE ? LIMIT 1', `%${w}%`);
    if (c) {
      const deals = all('SELECT title, stage, value FROM deals WHERE contact_id=?', c.id);
      const last = one('SELECT summary, created_at FROM activities WHERE contact_id=? ORDER BY created_at DESC LIMIT 1', c.id);
      return `${c.name} is a ${c.temperature.toLowerCase()} ${c.type.toLowerCase()} from ${c.source}, handled by ${c.agent}. ` +
        (deals.length ? `Deals: ${deals.map((d) => `${d.title} at ${d.stage}, ${aed(d.value, true)}`).join('; ')}. ` : 'No deals yet. ') +
        (last ? `Last activity: ${last.summary}` : '');
    }
  }
  return "I can tell you about the pipeline, new leads, deals closing, overdue items, today's agenda, the team, or any client by name.";
}
