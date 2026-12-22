# Winforth CRM

A CRM built for **Winforth Luxury Real Estate Brokerage LLC** (Dubai). It is designed around how the
business works, based on [winforth.ae](https://www.winforth.ae/): a luxury brokerage plus a
private-equity co-investor with 9 service lines and 47+ developer partners.

```bash
npm start            # → http://localhost:4300   (Node ≥ 22.13, no npm install needed)
npm run dev          # auto-restart on changes
npm run reset        # wipe DB; sample data re-seeds on next start
```

Zero dependencies: Node's built-in `http` and `sqlite`, plus a vanilla-JS single-page app.
Data lives in `data/winforth.db`.

## What's inside

| Module | What it does |
|---|---|
| **Dashboard** | Pipeline, weighted forecast, expected commission, monthly closings, lead sources, revenue by service line, team vs target, live activity feed |
| **Owner Briefing** *(CEO only)* | Daily "what you need to know" summary for the CEO: plays aloud, answers voice/typed questions. Preview of the planned voice manager ([docs/JARVIS.md](docs/JARVIS.md)) |
| **Leads & Clients** | Buyers, tenants, investors, sellers, landlords, corporates. Budget, areas, Golden Visa interest, hot/warm/cold, source, agent, follow-ups. One-click WhatsApp/call |
| **Pipeline** | Drag-and-drop kanban: Inquiry → Qualified → Viewing → Offer → Agreement (MOU/Form F) → Transfer (DLD/Ejari/Oqood) → Won/Lost. Filter by service line; stale deals flagged after 7 days |
| **Inventory** | Sale / Rent / Off-plan / Sold listings with developer, payment plan, handover, yield, exclusivity |
| **Matching** | Scores each client against inventory (budget, area, type, beds) and each property against clients |
| **Tasks** | Overdue / Today / Upcoming, linked to clients and deals |
| **Team** | Per-agent pipeline, commission, target, overdue load across the 3 offices |

**Service lines** (from winforth.ae/services), each with a default commission %: Sale, Rental,
Off-plan, Commercial, Mortgage, Co-Investment, Turnkey/Interior, Property Management, Escrow.

## Lead capture webhook

Point the website contact form, WhatsApp Business, Property Finder/Bayut lead emails or Meta Lead Ads
(via Zapier/Make) at:

```bash
curl -X POST http://localhost:4300/api/inbound/lead \
  -H 'content-type: application/json' -H 'x-api-key: $WINFORTH_API_KEY' \
  -d '{"name":"Jane Doe","phone":"+971501234567","source":"Website Inquiry","budget":3000000,"area":"Dubai Marina","message":"2BR sea view"}'
```

The webhook deduplicates by phone/email (a repeat inquiry gets logged on the existing client) and
assigns the lead round-robin to client-facing agents. It also creates a **"respond within 15 min"** task.

## API

REST + JSON under `/api`: `contacts`, `deals`, `properties`, `tasks`, `activities`, `team` (each has
GET list with `?field=value` filters, plus GET/POST/PUT/DELETE by id). There are also `dashboard`,
`briefing`, `assistant/ask?q=`, `events?since=`, `search?q=`, `contacts/:id/matches`,
`properties/:id/matches` and `inbound/lead`.

## Roles & demo profiles
The CEO (`is_owner`) is the only person who can see the **Owner Briefing**. The server enforces this too:
`/api/briefing` and `/api/assistant/ask` return 403 for everyone else. Other team members get a "My day" card
instead, and their dashboard lists only their own hot leads and overdue items. Use the profile menu (top right)
to switch between team members and preview each view. **This is a demo identity switch, not authentication.**

## Images
Team headshots, listing photos, office and interior-gallery images come from winforth.ae and are stored in
`public/img/`. Client portraits in `public/img/people/` are demo photos from randomuser.me. They belong to the
fictional sample clients only. Remove them along with the sample data.

The atmosphere photos in `public/img/stock/` include the Dubai skyline, Marina, Palm, interiors and offices. They come from
[Unsplash](https://unsplash.com/license), whose licence allows free commercial use with no attribution required. They
appear in the page banners, on pipeline cards that have no linked property, and on the dashboard and briefing hero cards.

## Before going live
- The sample **clients and deals are fictional**. Run `npm run reset`, then remove the seed call in `server/db.js` (or delete records in the UI).
- Add user login. Right now anyone who can reach the server has full access. Set `WINFORTH_API_KEY` for the webhook.
- Host it behind HTTPS (e.g. a small VPS or Fly.io) and back up `data/winforth.db`.
- Next: WhatsApp Business API sync, Property Finder/Bayut listing sync, document storage (passport,
  Emirates ID, Form F, SPA), commission splits/payouts, Arabic UI.
