// Winforth CRM — database layer (Node built-in SQLite, zero dependencies)
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
// On Vercel only /tmp is writable, and it is wiped whenever the function restarts (demo mode).
const DB_PATH = process.env.WINFORTH_DB
  || (process.env.VERCEL ? '/tmp/winforth.db' : join(__dirname, '..', 'data', 'winforth.db'));

mkdirSync(dirname(DB_PATH), { recursive: true });
const fresh = !existsSync(DB_PATH);
export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

// ---------------------------------------------------------------------------
// Business vocabulary — derived from winforth.ae (services, listing types, partners)
// ---------------------------------------------------------------------------
export const META = {
  contactTypes: ['Buyer', 'Tenant', 'Investor', 'Seller', 'Landlord', 'Developer', 'Corporate'],
  contactStatus: ['New', 'Contacted', 'Qualified', 'Nurturing', 'Client', 'Lost'],
  temperatures: ['Hot', 'Warm', 'Cold'],
  sources: ['Website Inquiry', 'WhatsApp', 'Property Finder', 'Bayut', 'Instagram', 'TikTok',
    'YouTube', 'LinkedIn', 'Facebook', 'Referral', 'Walk-in', 'Developer Event', 'Cold Call'],
  // Services offered on winforth.ae/services
  services: ['Sale', 'Rental', 'Off-plan', 'Commercial', 'Mortgage', 'Co-Investment',
    'Turnkey / Interior', 'Property Management', 'Escrow'],
  stages: [
    { key: 'Inquiry', probability: 10 },
    { key: 'Qualified', probability: 25 },
    { key: 'Viewing', probability: 40 },
    { key: 'Offer', probability: 60 },
    { key: 'Agreement', probability: 80 },   // MOU / Form F / Tenancy contract / SPA
    { key: 'Transfer', probability: 90 },    // DLD transfer / Ejari / Oqood / handover
    { key: 'Won', probability: 100 },
    { key: 'Lost', probability: 0 },
  ],
  defaultCommission: {   // % of deal value (rental = % of annual rent)
    'Sale': 2, 'Rental': 5, 'Off-plan': 5, 'Commercial': 2, 'Mortgage': 1,
    'Co-Investment': 3, 'Turnkey / Interior': 15, 'Property Management': 8, 'Escrow': 0.5,
  },
  listingTypes: ['Sale', 'Rent', 'Offplan', 'Sold'],
  categories: ['Residential', 'Commercial'],
  propertyTypes: ['Apartment', 'Villa', 'Townhouse', 'Penthouse', 'Office', 'Retail', 'Plot', 'Warehouse'],
  propertyStatus: ['Available', 'Reserved', 'Sold', 'Rented', 'Off-market'],
  developers: ['Emaar', 'DAMAC', 'Ellington', 'Sobha', 'Nakheel', 'Meraas', 'Dubai Properties',
    'Wasl', 'Dubai South', 'Danube', 'Binghatti', 'LMD', 'Mr. Eight Development', 'Other'],
  communities: ['Downtown Dubai', 'Business Bay', 'Dubai Marina', 'Palm Jumeirah', 'Dubai Hills Estate',
    'Arabian Ranches', 'DAMAC Hills', 'The Heights Country Club', 'Mira', 'JLT', 'JVC', 'Al Furjan',
    'Tilal Al Ghaf', 'Dubai Creek Harbour', 'Town Square', 'Dubailand', 'Deira', 'Dubai South'],
  activityTypes: ['Call', 'WhatsApp', 'Email', 'Viewing', 'Meeting', 'Note'],
  priorities: ['High', 'Medium', 'Low'],
  offices: ['Head Office — Opera Grand, Downtown', 'Branch — Radisson Blu, Baniyas Rd', 'Branch — Dubai Investment Park'],
};

export const stageProbability = (stage) => META.stages.find((s) => s.key === stage)?.probability ?? 0;

db.exec(`
CREATE TABLE IF NOT EXISTS team (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, role TEXT, email TEXT, phone TEXT,
  office TEXT, photo_url TEXT, is_owner INTEGER DEFAULT 0, active INTEGER DEFAULT 1,
  monthly_target REAL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS contacts (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT, email TEXT, nationality TEXT,
  type TEXT DEFAULT 'Buyer', source TEXT, status TEXT DEFAULT 'New', temperature TEXT DEFAULT 'Warm',
  budget_min REAL, budget_max REAL, areas TEXT, property_type TEXT, beds INTEGER,
  golden_visa INTEGER DEFAULT 0, notes TEXT, photo_url TEXT, agent_id INTEGER REFERENCES team(id),
  created_at TEXT DEFAULT (datetime('now')), last_contacted_at TEXT, next_follow_up TEXT
);
CREATE TABLE IF NOT EXISTS properties (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, listing_type TEXT, category TEXT DEFAULT 'Residential',
  property_type TEXT, developer TEXT, community TEXT, beds INTEGER, baths INTEGER, size_sqft REAL,
  price REAL, status TEXT DEFAULT 'Available', exclusive INTEGER DEFAULT 0, payment_plan TEXT,
  handover TEXT, expected_yield REAL, url TEXT, image_url TEXT, gallery TEXT, owner_id INTEGER REFERENCES contacts(id),
  agent_id INTEGER REFERENCES team(id), created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS deals (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, service TEXT, stage TEXT DEFAULT 'Inquiry',
  contact_id INTEGER REFERENCES contacts(id) ON DELETE SET NULL,
  property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
  agent_id INTEGER REFERENCES team(id), value REAL DEFAULT 0, commission_pct REAL,
  expected_close TEXT, lost_reason TEXT, notes TEXT,
  created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')),
  stage_changed_at TEXT DEFAULT (datetime('now')), closed_at TEXT
);
CREATE TABLE IF NOT EXISTS activities (
  id INTEGER PRIMARY KEY, type TEXT, summary TEXT,
  contact_id INTEGER REFERENCES contacts(id) ON DELETE CASCADE,
  deal_id INTEGER REFERENCES deals(id) ON DELETE CASCADE,
  agent_id INTEGER REFERENCES team(id), created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, due_at TEXT, done INTEGER DEFAULT 0,
  priority TEXT DEFAULT 'Medium',
  contact_id INTEGER REFERENCES contacts(id) ON DELETE CASCADE,
  deal_id INTEGER REFERENCES deals(id) ON DELETE CASCADE,
  agent_id INTEGER REFERENCES team(id), created_at TEXT DEFAULT (datetime('now')), completed_at TEXT
);
-- Event stream: every meaningful change lands here. The voice manager ("Jarvis")
-- reads this to tell the owner what happened since they last asked.
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY, kind TEXT, entity TEXT, entity_id INTEGER, importance INTEGER DEFAULT 1,
  message TEXT, created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_events_created ON events(created_at);
CREATE INDEX IF NOT EXISTS idx_deals_stage ON deals(stage);
CREATE INDEX IF NOT EXISTS idx_tasks_due ON tasks(done, due_at);
`);

// lightweight migrations for databases created by older versions
for (const sql of ['ALTER TABLE properties ADD COLUMN image_url TEXT', 'ALTER TABLE properties ADD COLUMN gallery TEXT',
  'ALTER TABLE team ADD COLUMN photo_url TEXT', 'ALTER TABLE contacts ADD COLUMN photo_url TEXT']) { try { db.exec(sql); } catch { /* already applied */ } }

export function logEvent(kind, entity, entityId, message, importance = 1) {
  db.prepare('INSERT INTO events (kind, entity, entity_id, message, importance) VALUES (?,?,?,?,?)')
    .run(kind, entity, entityId ?? null, message, importance);
}

const { seed, backfillDemoMedia } = await import('./seed.js');
if (fresh) {
  seed(db, META);
  console.log('Seeded sample data into', DB_PATH);
}
backfillDemoMedia(db);
