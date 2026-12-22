# "Jarvis" — Winforth Voice Manager (planned)

> **Status:** planned. The CRM already ships the data layer and a browser preview
> (Owner Briefing page → ▶ Play / 🎙 Ask). This doc is the plan for the real thing.

## Goal
A voice assistant for the owner (CEO) that **tells her everything going on in the business**
without opening the CRM: money, leads, deals, team, and what needs her attention. She can
ask follow-up questions and give simple commands by voice.

## What already exists in the CRM (built for Jarvis)

| Endpoint | Purpose for Jarvis |
|---|---|
| `GET /api/briefing` | Full owner briefing: `metrics`, `sections[]` (money, leads, attention, closing, today, big moves, team) **and** a ready-to-speak `speech` script |
| `GET /api/assistant/ask?q=…` | Rule-based Q&A (pipeline, leads, closing, overdue, today, team, "tell me about <client>"). **Stand-in until the LLM is wired up** |
| `GET /api/events?since=<ts>&min_importance=2` | Event stream of everything that changed (new leads, stage moves, wins/losses, repeat inquiries, completed tasks). Jarvis polls this for **proactive alerts** |
| `GET /api/dashboard` | KPIs, stage/source/service breakdowns, agent leaderboard |
| `GET /api/contacts/:id`, `/api/deals/:id`, `/api/properties/:id` | Deep-dive detail incl. timeline + tasks |
| `GET /api/search?q=` | Resolve names spoken by the owner ("the Palm villa", "Khalid") |
| `POST/PUT /api/tasks`, `/api/activities`, `/api/deals/:id` | Voice commands ("remind Shaukat to call Omar at 4", "mark Palm villa as won") |

The `events.importance` column is the key Jarvis signal: `1` routine, `2` notable (hot lead,
deal ≥ AED 5M moved, repeat inquiry), `3` critical (deal won, big agreement).

## Architecture (v1 recommendation)

```
 Owner (phone / AirPods / smart speaker / WhatsApp voice note)
        │  speech
        ▼
 ┌──────────────┐  STT (Whisper / Deepgram / browser)   ┌────────────────────┐
 │ Voice client │ ───────────────────────────────────▶ │  Jarvis service    │
 │ (PWA / app)  │ ◀─────────────────────────────────── │  Claude + tools    │
 └──────────────┘  TTS (ElevenLabs / OpenAI / Polly)   └─────────┬──────────┘
                                                                 │ REST (API key)
                                                                 ▼
                                                         Winforth CRM API
```

- **Brain:** Claude (latest model) with tool use. Each CRM endpoint above becomes a tool
  (`get_briefing`, `search`, `get_deal`, `create_task`, `update_deal_stage`, …). The model decides
  which to call and phrases the answer for speech (short sentences, "dirhams", no tables).
- **Proactive mode:** a worker polls `/api/events?min_importance=2` every minute and pushes
  alerts ("Elena just signed the MOU on Serro 2 — 6.72 million") via push notification / WhatsApp.
- **Scheduled briefings:** 8:30 am Dubai daily briefing + Friday weekly review (pipeline change,
  wins/losses, agent performance vs target).
- **Write actions need confirmation:** "Mark the Palm villa deal as won?" → "Yes" before any `PUT`.

## Things to decide before building
1. **Channel:** mobile PWA with push-to-talk, WhatsApp voice notes (very natural for Dubai), or
   a smart speaker? (PWA + WhatsApp is the recommended first pair.)
2. **Languages:** English only, or English + Arabic (+ Hindi/Urdu for team use)?
3. ~~Who gets Jarvis~~ **Decided: CEO only.** The briefing is already locked to `is_owner` in the CRM.
4. **Voice/persona:** name, voice, formality.
5. **Hosting & auth:** CRM must move off localhost, get user login, and `WINFORTH_API_KEY` set.

## Roadmap
- [x] Event stream + importance levels
- [x] Owner briefing (structured + spoken script)
- [x] Browser preview: TTS playback, mic input, rule-based Q&A
- [ ] Auth + per-user API keys on the CRM
- [ ] Jarvis service: Claude tool-use over CRM API
- [ ] Proactive alerts worker (events → push / WhatsApp)
- [ ] Scheduled daily / weekly briefings
- [ ] Voice commands with confirmation
- [ ] Arabic support
