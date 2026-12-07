# Pickd architecture

## Principles

1. **Search first, ask second.** Questions are generated from what the search found, never from a fixed script.
2. **AI only where language is involved.** Understanding the craving, reading reviews and answering free-form follow-ups use a small, cheap model. Ranking, deciding what to ask and building options are plain code, which is free, instant and predictable.
3. **One paid search per craving.** Everything after that (answering questions, re-ranking, follow-ups) reuses the data the browser already holds.
4. **Never invent.** Review quotes are checked to exist verbatim in a real review. Flavor bars need at least two mentions or they show "not enough mentions yet". The model only ever sees the data it's asked about.
5. **Stateless.** No accounts, no saved sessions. The browser keeps the conversation; the server keeps only anonymous analytics.

## Flow

```
Browser                                   Cloudflare Pages Functions               External
───────                                   ──────────────────────────               ────────
"spicy goat dum, pickup" ──POST /api/search──▶ 1. interpret: rules + LLM ───────────▶ Gemini
                                              2. geocode typed city (or GPS) ───────▶ Geocoding API
                                              3. ONE Text Search (20 places + reviews) ▶ Places API (New)
                                              4. analyze: all reviews in ONE LLM call ─▶ Gemini
                                                 (keyword fallback, quote verification)
             ◀── prefs + analysed candidates ──
shared/engine.ts (in the browser):
  rank() → nextQuestion() → Question with counted options, or top-3 picks
  tap an option → prefs patch → rank()/nextQuestion() again (free)
free-text reply ─────POST /api/interpret────▶ updates prefs; new search only if dish/place changed
follow-up ───────────POST /api/answer───────▶ LLM over the compact candidate table (fallback: rule answers)
page views, clicks ──POST /api/track────────▶ D1 (anonymous)
```

## Files

| Path | What it does |
|---|---|
| `shared/types.ts` | Types shared by browser and server |
| `shared/parse.ts` | Rule-based craving parser (style, meat, heat, oil, mode, party size, city) |
| `shared/heuristics.ts` | Keyword review reading (fallback) and quote verification |
| `shared/engine.ts` | Scoring, question selection (impact on top 3), "pick this if…" lines |
| `shared/links.ts` | Ways to order: tel:, website, Maps, DoorDash / Uber Eats search links |
| `shared/demo.ts` | Fictional demo restaurants for keyless mode |
| `functions/api/search.ts` | Interpret → locate → Places → analyze → respond, with daily cost cap |
| `functions/api/interpret.ts` | Free-text replies mid-conversation |
| `functions/api/answer.ts` | Follow-up questions about the picks |
| `functions/api/track.ts` | Anonymous page view / click events |
| `functions/api/stats.ts` | Private JSON stats (needs `STATS_KEY`) |
| `functions/_lib/*` | Places client, LLM client, AI prompts, analytics, rate limit |
| `src/*` | React front end (Stitch "Tactile Editorial" design) |

## How a question gets chosen

`nextQuestion()` looks at the top 12 ranked places and builds candidate questions only for things the person hasn't said:

- **Bone-in?** when some places clearly do bone-in and others don't.
- **Heat?** when reviews show both hot and mild places.
- **Drive?** when some of the strongest options are far but decent ones are close.
- **Pickup or delivery?** when delivery availability splits.

Options with zero matches are dropped; a question left with one option is dropped. Each remaining question is scored by how many of its options would change the top 3, and the highest-impact one is asked. If nothing would change the top 3, Pickd skips straight to picks. At most two questions per craving.

## Cost controls

- Places field mask is limited to what the UI uses; one Text Search returns reviews for all 20 places (no per-place detail calls).
- Drive time is estimated from distance (no routing API).
- Voice uses the browser's built-in speech recognition (no server cost).
- `DAILY_SEARCH_CAP` stops paid searches for the day; a per-visitor rate limit stops bursts.
- Set a per-day quota on the Places API in Google Cloud as the final backstop.
