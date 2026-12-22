// Sample data so the CRM is alive on first run. Team and listings mirror winforth.ae;
// all clients/leads below are FICTIONAL sample records — delete them before going live.
// META is passed in by db.js (avoids a circular import).

const pad = (n) => String(n).padStart(2, '0');
export function sqlDate(offsetDays = 0, hour = null) {
  const d = new Date(Date.now() + offsetDays * 864e5);
  if (hour !== null) d.setUTCHours(hour, 0, 0, 0);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:00`;
}

export function seed(db, META) {
  const ins = (table, row) => {
    const keys = Object.keys(row);
    return db.prepare(`INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`)
      .run(...keys.map((k) => row[k])).lastInsertRowid;
  };

  // --- Team (public roles from winforth.ae/our-team) ---
  const team = [
    { name: 'Shelina Datoo', photo_url: '/img/team/shelina.jpg', role: 'CEO & Investor', is_owner: 1, office: META.offices[0], email: 'ceo@winforth.ae', monthly_target: 0 },
    { name: 'Muhammad M.', photo_url: '/img/team/mehdi.jpg', role: 'CFO & Director, Commercial Investments', office: META.offices[0], monthly_target: 400000 },
    { name: 'Mohammad Abdullah', photo_url: '/img/team/abdullah.jpg', role: 'Director, Residential Investments', office: META.offices[0], monthly_target: 350000 },
    { name: 'Maria Gonzales', photo_url: '/img/team/maria.jpg', role: 'Operations Manager', office: META.offices[0], monthly_target: 0 },
    { name: 'Shaukat Sheikh', photo_url: '/img/team/shaukat.jpg', role: 'Client Advisor', office: META.offices[1], monthly_target: 150000 },
  ].map((t) => ins('team', t));
  const [CEO, CFO, MA, OPS, SS] = team;

  // --- Inventory (based on listings on winforth.ae) ---
  const P = (r) => ins('properties', r);
  const props = [
    P({ title: 'Serro 2 at The Heights by Emaar', image_url: '/img/serro.webp', gallery: '/img/gallery/g11.jpg,/img/gallery/g1.jpg,/img/gallery/g7.jpg,/img/gallery/g4.jpg', listing_type: 'Offplan', property_type: 'Villa', developer: 'Emaar', community: 'The Heights Country Club', beds: 3, baths: 4, size_sqft: 3429, price: 6720000, exclusive: 1, payment_plan: '80/20', handover: 'Q4 2029', agent_id: MA, url: 'https://www.winforth.ae/property/serro-2-at-the-heights-by-emaar/' }),
    P({ title: 'DAMAC Sunset Park View — 4yr Payment Plan', image_url: '/img/damac.webp', listing_type: 'Offplan', property_type: 'Apartment', developer: 'DAMAC', community: 'DAMAC Hills', beds: 1, baths: 2, size_sqft: 782, price: 1286000, payment_plan: '4-year post-handover', handover: 'Q2 2029', agent_id: SS, url: 'https://www.winforth.ae/property/new-damac-launch-sunset-park-view-4-year-payment-plan/' }),
    P({ title: 'Berkeley Tower Grade A Offices by Ellington', image_url: '/img/berkeley.jpg', listing_type: 'Offplan', category: 'Commercial', property_type: 'Office', developer: 'Ellington', community: 'Business Bay', size_sqft: 1131, price: 5100000, expected_yield: 8.5, agent_id: CFO, url: 'https://www.winforth.ae/property/new-launch-grade-a-offices-berkeley-tower-by-ellington/' }),
    P({ title: '3 Bed + Maid Townhouse, Mira 1', image_url: '/img/mira.png', gallery: '/img/gallery/g10.jpg,/img/gallery/g5.jpg,/img/gallery/g2.jpg', listing_type: 'Rent', property_type: 'Townhouse', developer: 'Emaar', community: 'Mira', beds: 3, baths: 4, size_sqft: 2578, price: 180000, exclusive: 1, agent_id: SS, url: 'https://www.winforth.ae/property/3-bed-maids-room-townhouse-in-mira-1/' }),
    P({ title: 'The WOW Tower by Mr. Eight Development', image_url: '/img/wow.png', listing_type: 'Offplan', category: 'Commercial', property_type: 'Office', developer: 'Mr. Eight Development', community: 'Dubailand', size_sqft: 1267, price: 2700000, expected_yield: 14, agent_id: CFO, url: 'https://www.winforth.ae/property/the-wow-tower-by-mr-eight-development/' }),
    P({ title: 'Christian A. Rockfeller Tower Offices by LMD', image_url: '/img/rockfeller.jpg', listing_type: 'Offplan', category: 'Commercial', property_type: 'Office', developer: 'LMD', community: 'Business Bay', size_sqft: 1700, price: 4308000, expected_yield: 9, agent_id: CFO, url: 'https://www.winforth.ae/property/christian-a-rockfeller-tower-offices-by-lmd/' }),
    P({ title: 'Burj View Penthouse, Opera District', image_url: '/img/penthouse.jpg', gallery: '/img/gallery/g1.jpg,/img/gallery/g2.jpg,/img/gallery/g5.jpg,/img/gallery/g4.jpg', listing_type: 'Sale', property_type: 'Penthouse', developer: 'Emaar', community: 'Downtown Dubai', beds: 4, baths: 5, size_sqft: 5200, price: 18500000, exclusive: 1, agent_id: CEO }),
    P({ title: 'Signature Villa, Palm Jumeirah Frond G', image_url: '/img/palm.jpg', gallery: '/img/gallery/g12.jpg,/img/gallery/g3.jpg,/img/gallery/g8.jpg,/img/gallery/g6.jpg', listing_type: 'Sale', property_type: 'Villa', developer: 'Nakheel', community: 'Palm Jumeirah', beds: 5, baths: 6, size_sqft: 7100, price: 32000000, status: 'Reserved', agent_id: CEO }),
    P({ title: '2BR Marina Promenade, High Floor', image_url: '/img/marina.jpg', gallery: '/img/gallery/g3.jpg,/img/gallery/g2.jpg,/img/gallery/g9.jpg', listing_type: 'Sale', property_type: 'Apartment', developer: 'Emaar', community: 'Dubai Marina', beds: 2, baths: 3, size_sqft: 1450, price: 3150000, agent_id: SS }),
    P({ title: 'Furnished 1BR, JLT Cluster D', image_url: '/img/gallery/g3.jpg', gallery: '/img/gallery/g3.jpg,/img/gallery/g2.jpg,/img/gallery/g4.jpg', listing_type: 'Rent', property_type: 'Apartment', developer: 'Other', community: 'JLT', beds: 1, baths: 1, size_sqft: 820, price: 95000, agent_id: SS }),
    P({ title: '4BR Villa, Al Furjan (Winforth development)', image_url: '/img/furjan.jpg', gallery: '/img/gallery/g11.jpg,/img/gallery/g3.jpg,/img/gallery/g7.jpg,/img/gallery/g10.jpg', listing_type: 'Sale', property_type: 'Villa', developer: 'Other', community: 'Al Furjan', beds: 4, baths: 5, size_sqft: 3900, price: 5400000, exclusive: 1, agent_id: MA }),
    P({ title: 'Sobha Hartland II — 2BR', image_url: '/img/gallery/g8.jpg', gallery: '/img/gallery/g8.jpg,/img/gallery/g12.jpg,/img/gallery/g5.jpg', listing_type: 'Offplan', property_type: 'Apartment', developer: 'Sobha', community: 'Dubai Creek Harbour', beds: 2, baths: 2, size_sqft: 1210, price: 2450000, payment_plan: '60/40', handover: 'Q1 2028', agent_id: MA }),
    P({ title: 'Arabian Ranches 3BR Family Villa', image_url: '/img/ranches.jpg', listing_type: 'Sold', property_type: 'Villa', developer: 'Emaar', community: 'Arabian Ranches', beds: 3, baths: 4, size_sqft: 3100, price: 4800000, status: 'Sold', agent_id: MA }),
  ];

  // --- Contacts (fictional sample clients) ---
  const C = (r) => ins('contacts', r);
  const c = {
    khalid: C({ name: 'Khalid Al Mansoori', photo_url: '/img/people/c1.jpg', phone: '+971 50 111 2201', email: 'khalid.m@example.com', nationality: 'UAE', type: 'Investor', source: 'Referral', status: 'Qualified', temperature: 'Hot', budget_min: 15000000, budget_max: 35000000, areas: 'Palm Jumeirah, Downtown Dubai', property_type: 'Villa', beds: 5, agent_id: CEO, created_at: sqlDate(-40), last_contacted_at: sqlDate(-1), next_follow_up: sqlDate(1, 9) }),
    elena: C({ name: 'Elena Petrova', photo_url: '/img/people/c2.jpg', phone: '+7 916 555 0192', email: 'elena.p@example.com', nationality: 'Russia', type: 'Buyer', source: 'Instagram', status: 'Qualified', temperature: 'Hot', budget_min: 5000000, budget_max: 7500000, areas: 'The Heights Country Club, Dubai Hills Estate', property_type: 'Villa', beds: 3, golden_visa: 1, agent_id: MA, created_at: sqlDate(-12), last_contacted_at: sqlDate(-2), next_follow_up: sqlDate(0, 11) }),
    raj: C({ name: 'Raj Malhotra', photo_url: '/img/people/c12.jpg', phone: '+91 98200 44112', email: 'raj.m@example.com', nationality: 'India', type: 'Investor', source: 'LinkedIn', status: 'Nurturing', temperature: 'Warm', budget_min: 2000000, budget_max: 5500000, areas: 'Business Bay, Dubailand', property_type: 'Office', agent_id: CFO, created_at: sqlDate(-25), last_contacted_at: sqlDate(-9), next_follow_up: sqlDate(-2, 10) }),
    sophie: C({ name: 'Sophie Laurent', photo_url: '/img/people/c4.jpg', phone: '+33 6 12 34 56 78', email: 'sophie.l@example.com', nationality: 'France', type: 'Tenant', source: 'Property Finder', status: 'Contacted', temperature: 'Hot', budget_min: 150000, budget_max: 200000, areas: 'Mira, Arabian Ranches', property_type: 'Townhouse', beds: 3, agent_id: SS, created_at: sqlDate(-3), last_contacted_at: sqlDate(-1), next_follow_up: sqlDate(0, 14) }),
    omar: C({ name: 'Omar Haddad', photo_url: '/img/people/c5.jpg', phone: '+962 79 555 7788', email: 'omar.h@example.com', nationality: 'Jordan', type: 'Buyer', source: 'Website Inquiry', status: 'New', temperature: 'Warm', budget_min: 1000000, budget_max: 1500000, areas: 'DAMAC Hills, JVC', property_type: 'Apartment', beds: 1, agent_id: SS, created_at: sqlDate(0, 6) }),
    chen: C({ name: 'Chen Wei', photo_url: '/img/people/c6.jpg', phone: '+86 139 0000 8821', email: 'chen.w@example.com', nationality: 'China', type: 'Investor', source: 'Developer Event', status: 'Qualified', temperature: 'Warm', budget_min: 8000000, budget_max: 12000000, areas: 'Business Bay', property_type: 'Office', agent_id: CFO, created_at: sqlDate(-18), last_contacted_at: sqlDate(-4), next_follow_up: sqlDate(2, 10) }),
    amina: C({ name: 'Amina Yusuf', photo_url: '/img/people/c9.jpg', phone: '+234 803 555 1200', email: 'amina.y@example.com', nationality: 'Nigeria', type: 'Buyer', source: 'TikTok', status: 'New', temperature: 'Cold', budget_min: 2000000, budget_max: 3200000, areas: 'Dubai Marina', property_type: 'Apartment', beds: 2, agent_id: SS, created_at: sqlDate(0, 4) }),
    james: C({ name: 'James Whitfield', photo_url: '/img/people/c8.jpg', phone: '+44 7700 900123', email: 'james.w@example.com', nationality: 'UK', type: 'Landlord', source: 'Referral', status: 'Client', temperature: 'Warm', areas: 'Mira', agent_id: OPS, created_at: sqlDate(-120), last_contacted_at: sqlDate(-6) }),
    noor: C({ name: 'Noor Al Shamsi', photo_url: '/img/people/c11.jpg', phone: '+971 55 777 3344', email: 'noor.s@example.com', nationality: 'UAE', type: 'Buyer', source: 'WhatsApp', status: 'Client', temperature: 'Hot', budget_min: 4000000, budget_max: 6000000, areas: 'Al Furjan, Arabian Ranches', property_type: 'Villa', beds: 4, agent_id: MA, created_at: sqlDate(-60), last_contacted_at: sqlDate(-1) }),
    hans: C({ name: 'Hans Becker', photo_url: '/img/people/c3.jpg', phone: '+49 151 2345 6789', email: 'hans.b@example.com', nationality: 'Germany', type: 'Investor', source: 'YouTube', status: 'Contacted', temperature: 'Warm', budget_min: 2000000, budget_max: 3000000, areas: 'Dubai Creek Harbour, JVC', property_type: 'Apartment', beds: 2, golden_visa: 1, agent_id: MA, created_at: sqlDate(-6), last_contacted_at: sqlDate(-5), next_follow_up: sqlDate(-1, 12) }),
    fatima: C({ name: 'Fatima Rahimi', photo_url: '/img/people/c7.jpg', phone: '+971 52 444 9090', email: 'fatima.r@example.com', nationality: 'Afghanistan', type: 'Tenant', source: 'Bayut', status: 'Lost', temperature: 'Cold', budget_min: 80000, budget_max: 100000, areas: 'JLT', property_type: 'Apartment', beds: 1, agent_id: SS, created_at: sqlDate(-30), last_contacted_at: sqlDate(-20) }),
    alrostamani: C({ name: 'Gulf Horizon Holdings', phone: '+971 4 555 0101', email: 'procurement@example.com', nationality: 'UAE', type: 'Corporate', source: 'Cold Call', status: 'Qualified', temperature: 'Hot', budget_min: 4000000, budget_max: 10000000, areas: 'Business Bay', property_type: 'Office', notes: 'Wants 2 floors for HQ + co-invest in 1 unit.', agent_id: CFO, created_at: sqlDate(-15), last_contacted_at: sqlDate(-3), next_follow_up: sqlDate(0, 15) }),
  };

  // --- Deals across Winforth's service lines ---
  const D = (r) => ins('deals', { commission_pct: META.defaultCommission[r.service], ...r });
  const deals = {
    palm: D({ title: 'Palm Jumeirah Signature Villa — Khalid', service: 'Sale', stage: 'Agreement', contact_id: c.khalid, property_id: props[7], agent_id: CEO, value: 32000000, expected_close: sqlDate(10).slice(0, 10), stage_changed_at: sqlDate(-2), created_at: sqlDate(-35) }),
    serro: D({ title: 'Serro 2 Villa — Elena (Golden Visa)', service: 'Off-plan', stage: 'Offer', contact_id: c.elena, property_id: props[0], agent_id: MA, value: 6720000, expected_close: sqlDate(14).slice(0, 10), stage_changed_at: sqlDate(-1), created_at: sqlDate(-10) }),
    wow: D({ title: 'WOW Tower Office — Raj', service: 'Commercial', stage: 'Viewing', contact_id: c.raj, property_id: props[4], agent_id: CFO, value: 2700000, expected_close: sqlDate(30).slice(0, 10), stage_changed_at: sqlDate(-12), created_at: sqlDate(-20) }),
    mira: D({ title: 'Mira 1 Townhouse Rental — Sophie', service: 'Rental', stage: 'Viewing', contact_id: c.sophie, property_id: props[3], agent_id: SS, value: 180000, expected_close: sqlDate(5).slice(0, 10), stage_changed_at: sqlDate(-1), created_at: sqlDate(-3) }),
    berkeley: D({ title: 'Berkeley Tower 2 Floors — Gulf Horizon', service: 'Commercial', stage: 'Qualified', contact_id: c.alrostamani, property_id: props[2], agent_id: CFO, value: 10200000, expected_close: sqlDate(45).slice(0, 10), stage_changed_at: sqlDate(-3), created_at: sqlDate(-14) }),
    coinv: D({ title: 'Co-Investment — Rockfeller Tower unit', service: 'Co-Investment', stage: 'Offer', contact_id: c.chen, property_id: props[5], agent_id: CFO, value: 4308000, expected_close: sqlDate(21).slice(0, 10), stage_changed_at: sqlDate(-9), created_at: sqlDate(-16) }),
    furjan: D({ title: 'Al Furjan 4BR Villa — Noor', service: 'Sale', stage: 'Transfer', contact_id: c.noor, property_id: props[10], agent_id: MA, value: 5400000, expected_close: sqlDate(3).slice(0, 10), stage_changed_at: sqlDate(-4), created_at: sqlDate(-50) }),
    mortgage: D({ title: 'Mortgage — Noor (Al Furjan)', service: 'Mortgage', stage: 'Agreement', contact_id: c.noor, agent_id: OPS, value: 3780000, expected_close: sqlDate(3).slice(0, 10), stage_changed_at: sqlDate(-5), created_at: sqlDate(-30) }),
    turnkey: D({ title: 'Turnkey Fit-out — Palm Villa', service: 'Turnkey / Interior', stage: 'Qualified', contact_id: c.khalid, agent_id: CEO, value: 1800000, expected_close: sqlDate(60).slice(0, 10), stage_changed_at: sqlDate(-6), created_at: sqlDate(-8) }),
    pm: D({ title: 'Property Management — Whitfield portfolio', service: 'Property Management', stage: 'Won', contact_id: c.james, agent_id: OPS, value: 420000, expected_close: sqlDate(-10).slice(0, 10), closed_at: sqlDate(-10), stage_changed_at: sqlDate(-10), created_at: sqlDate(-40) }),
    ranches: D({ title: 'Arabian Ranches Villa — sold', service: 'Sale', stage: 'Won', contact_id: c.noor, property_id: props[12], agent_id: MA, value: 4800000, expected_close: sqlDate(-18).slice(0, 10), closed_at: sqlDate(-18), stage_changed_at: sqlDate(-18), created_at: sqlDate(-70) }),
    damac: D({ title: 'DAMAC Sunset Park 1BR — Omar', service: 'Off-plan', stage: 'Inquiry', contact_id: c.omar, property_id: props[1], agent_id: SS, value: 1286000, expected_close: sqlDate(40).slice(0, 10), created_at: sqlDate(0, 6), stage_changed_at: sqlDate(0, 6) }),
    sobha: D({ title: 'Sobha Hartland II 2BR — Hans', service: 'Off-plan', stage: 'Qualified', contact_id: c.hans, property_id: props[11], agent_id: MA, value: 2450000, expected_close: sqlDate(25).slice(0, 10), stage_changed_at: sqlDate(-5), created_at: sqlDate(-6) }),
    jlt: D({ title: 'JLT 1BR Rental — Fatima', service: 'Rental', stage: 'Lost', contact_id: c.fatima, property_id: props[9], agent_id: SS, value: 95000, lost_reason: 'Chose cheaper unit via another agency', closed_at: sqlDate(-20), stage_changed_at: sqlDate(-20), created_at: sqlDate(-30) }),
  };

  // --- Activities ---
  const A = (r) => ins('activities', r);
  A({ type: 'Viewing', summary: 'Second viewing of Frond G villa with family. Loved the beach plot; asking about service charges.', contact_id: c.khalid, deal_id: deals.palm, agent_id: CEO, created_at: sqlDate(-5) });
  A({ type: 'Meeting', summary: 'MOU drafted, Form F sent to seller for signature.', contact_id: c.khalid, deal_id: deals.palm, agent_id: CEO, created_at: sqlDate(-2) });
  A({ type: 'WhatsApp', summary: 'Sent Serro 2 floor plans + 80/20 payment plan. Elena confirmed Golden Visa is key driver.', contact_id: c.elena, deal_id: deals.serro, agent_id: MA, created_at: sqlDate(-2) });
  A({ type: 'Call', summary: 'Elena offered AED 6.5M; Emaar holding at list. Countering at 6.62M.', contact_id: c.elena, deal_id: deals.serro, agent_id: MA, created_at: sqlDate(-1) });
  A({ type: 'Viewing', summary: 'Viewed Mira 1 townhouse. Needs school nearby — shared GEMS info.', contact_id: c.sophie, deal_id: deals.mira, agent_id: SS, created_at: sqlDate(-1) });
  A({ type: 'Email', summary: 'Sent yield comparison WOW vs Berkeley vs Rockfeller.', contact_id: c.raj, deal_id: deals.wow, agent_id: CFO, created_at: sqlDate(-9) });
  A({ type: 'Meeting', summary: 'DLD transfer appointment booked; manager cheque ready.', contact_id: c.noor, deal_id: deals.furjan, agent_id: MA, created_at: sqlDate(-1) });
  A({ type: 'Call', summary: 'Gulf Horizon board approved budget for 2 floors. Wants co-invest structure doc.', contact_id: c.alrostamani, deal_id: deals.berkeley, agent_id: CFO, created_at: sqlDate(-3) });

  // --- Tasks ---
  const T = (r) => ins('tasks', r);
  T({ title: 'Call Omar — new website inquiry (respond < 15 min)', priority: 'High', due_at: sqlDate(0, 7), contact_id: c.omar, deal_id: deals.damac, agent_id: SS });
  T({ title: 'Follow up Raj on WOW Tower decision', priority: 'High', due_at: sqlDate(-2, 10), contact_id: c.raj, deal_id: deals.wow, agent_id: CFO });
  T({ title: 'Send Hans Sobha payment plan + Golden Visa checklist', priority: 'Medium', due_at: sqlDate(-1, 12), contact_id: c.hans, deal_id: deals.sobha, agent_id: MA });
  T({ title: 'Collect signed Form F from Palm villa seller', priority: 'High', due_at: sqlDate(1, 10), contact_id: c.khalid, deal_id: deals.palm, agent_id: CEO });
  T({ title: 'Prepare Ejari docs for Sophie', priority: 'Medium', due_at: sqlDate(2, 10), contact_id: c.sophie, deal_id: deals.mira, agent_id: OPS });
  T({ title: 'Send co-investment structure to Gulf Horizon', priority: 'High', due_at: sqlDate(0, 15), contact_id: c.alrostamani, deal_id: deals.berkeley, agent_id: CFO });
  T({ title: 'Attend DLD transfer — Al Furjan villa', priority: 'High', due_at: sqlDate(3, 9), contact_id: c.noor, deal_id: deals.furjan, agent_id: MA });
  T({ title: 'Quarterly rent statement to James Whitfield', priority: 'Low', due_at: sqlDate(5, 9), contact_id: c.james, agent_id: OPS });

  // --- Recent events for the briefing feed ---
  const E = (r) => ins('events', r);
  E({ kind: 'lead.created', entity: 'contact', entity_id: c.omar, importance: 2, message: 'New website inquiry from Omar Haddad — DAMAC Sunset Park, budget AED 1–1.5M.', created_at: sqlDate(0, 6) });
  E({ kind: 'lead.created', entity: 'contact', entity_id: c.amina, importance: 1, message: 'New TikTok lead Amina Yusuf — Dubai Marina 2BR, budget AED 2–3.2M.', created_at: sqlDate(0, 4) });
  E({ kind: 'deal.stage', entity: 'deal', entity_id: deals.serro, importance: 2, message: 'Serro 2 Villa — Elena moved to Offer (AED 6.72M).', created_at: sqlDate(-1) });
  E({ kind: 'deal.stage', entity: 'deal', entity_id: deals.palm, importance: 3, message: 'Palm Jumeirah Signature Villa moved to Agreement — AED 32M, Form F pending.', created_at: sqlDate(-2) });
}

// Adds demo photos/galleries to sample records in databases seeded before photos existed.
// Only fills empty fields, so it never overwrites anything edited in the CRM.
export function backfillDemoMedia(db) {
  const team = { 'Shelina Datoo': 'shelina', 'Muhammad M.': 'mehdi', 'Mohammad Abdullah': 'abdullah', 'Maria Gonzales': 'maria', 'Shaukat Sheikh': 'shaukat' };
  const people = { 'Khalid Al Mansoori': 'c1', 'Elena Petrova': 'c2', 'Raj Malhotra': 'c12', 'Sophie Laurent': 'c4', 'Omar Haddad': 'c5', 'Chen Wei': 'c6',
    'Amina Yusuf': 'c9', 'James Whitfield': 'c8', 'Noor Al Shamsi': 'c11', 'Hans Becker': 'c3', 'Fatima Rahimi': 'c7' };
  const t = db.prepare("UPDATE team SET photo_url=? WHERE name=? AND (photo_url IS NULL OR photo_url='')");
  for (const [n, f] of Object.entries(team)) t.run(`/img/team/${f}.jpg`, n);
  const c = db.prepare("UPDATE contacts SET photo_url=? WHERE name=? AND (photo_url IS NULL OR photo_url='')");
  for (const [n, f] of Object.entries(people)) c.run(`/img/people/${f}.jpg`, n);
  const g = (...ids) => ids.map((i) => `/img/gallery/g${i}.jpg`).join(',');
  const props = [['/img/serro.webp', null, g(11, 1, 7, 4)], ['/img/palm.jpg', null, g(12, 3, 8, 6)], ['/img/penthouse.jpg', null, g(1, 2, 5, 4)],
    ['/img/furjan.jpg', null, g(11, 3, 7, 10)], ['/img/marina.jpg', null, g(3, 2, 9)], ['/img/mira.png', null, g(10, 5, 2)]];
  const pg = db.prepare("UPDATE properties SET gallery=? WHERE image_url=? AND (gallery IS NULL OR gallery='')");
  for (const [img, , gal] of props) pg.run(gal, img);
  const pi = db.prepare("UPDATE properties SET image_url=?, gallery=? WHERE title=? AND (image_url IS NULL OR image_url='')");
  pi.run('/img/gallery/g3.jpg', g(3, 2, 4), 'Furnished 1BR, JLT Cluster D');
  pi.run('/img/gallery/g8.jpg', g(8, 12, 5), 'Sobha Hartland II — 2BR');
}
