# Pickd

**Tell Pickd what biryani you're craving. It searches nearby kitchens, reads the reviews, asks only what the results need, and gives you three honest picks with every way to order.**

Free to use. No login. Nothing saved about you.

- Type (or tap the mic and say) something like *"spicy Hyderabadi goat dum, not too oily, pickup tonight"*.
- Pickd runs one search, reads the reviews for every place it finds, and works out what actually splits them (bone-in vs boneless, heat, drive time, pickup vs delivery).
- It asks at most two questions, built from those results. Every option shows how many places match. Options that match nothing are never shown.
- You get a #1 pick, plus #2 and #3 with a "pick this if…" line each.
- Each place has *What diners say*, a flavor profile (each bar shows how many reviews it's based on, or "not enough mentions yet"), loved / watch-out, and ways to get it: call, the restaurant's own site, directions, or a search in DoorDash / Uber Eats.
- Ask follow-ups any time: "which has the biggest portion?", "least oily?", "make it chicken".

## Run it locally

You need Node 20+.

```bash
npm install
cp .dev.vars.example .dev.vars      # leave keys empty for demo mode
npm run db:migrate:local            # creates the local analytics table
npm run preview                     # builds, then serves site + API on http://localhost:8788
```

With no keys, Pickd runs in **demo mode** with fictional restaurants and reviews (clearly labelled), so you can try the whole flow for free.

For front-end work with hot reload, run `npm run dev:api` in one terminal and `npm run dev` in another (Vite on :5173 proxies `/api` to :8788).

```bash
npm test          # unit tests (engine, parsing, review reading, Places mapping, links)
npm run typecheck
```

## Deploy (Cloudflare Pages, free plan)

1. **Google Maps Platform key**: in Google Cloud, create a project with billing enabled, enable **Places API (New)** and **Geocoding API**, and create an API key restricted to those two APIs.
   - **Set a hard cost ceiling**: in *APIs & Services → Places API (New) → Quotas*, cap requests per day (e.g. 40). Also add a budget alert under *Billing → Budgets*.
2. **AI key**: get a Gemini API key from Google AI Studio. The default model is `gemini-2.5-flash-lite`. Any OpenAI-compatible provider works; see *Swap the AI provider* below.
3. **Cloudflare Pages**: *Workers & Pages → Create → Pages → Connect to Git*, pick this repo.
   - Build command: `npm run build` · Output directory: `dist`
   - Under *Settings → Variables and secrets*, add the secrets `GOOGLE_MAPS_KEY`, `LLM_API_KEY` and `STATS_KEY` (a long random string).
4. **Analytics database (D1)**:
   ```bash
   npx wrangler login
   npx wrangler d1 create pickd-analytics      # copy the database_id into wrangler.toml
   npm run db:migrate:remote
   ```
   Commit the updated `wrangler.toml`. Pages picks up the `DB` binding from it.
5. Push to `main`. Cloudflare builds and deploys automatically.

## What it costs to run

| Piece | What it's used for | Free allowance | After that |
|---|---|---|---|
| Google Places Text Search (Enterprise + Atmosphere) | One call per new search, returning up to 20 places with reviews | 1,000 calls / month | ~$40 per 1,000 |
| Google Geocoding | Turning a typed city into coordinates | 10,000 / month | ~$5 per 1,000 |
| Gemini 2.5 Flash-Lite | Understanding the craving, reading reviews, answering follow-ups | Free tier (rate-limited; Google may use free-tier data to improve its products) | ~$0.10 / 1M input, $0.40 / 1M output tokens. Roughly $0.002 per search |
| Cloudflare Pages + Functions + D1 | Hosting, API, analytics | 100,000 requests / day, 5 GB D1 | n/a at this scale |

Answering Pickd's questions, re-ranking and the flavor profile all run in the browser for free. Only a **new dish or a new place** triggers another paid search. `DAILY_SEARCH_CAP` (default 40/day, set in `wrangler.toml`) stops paid searches for the rest of the day once it's reached, which keeps usage around Google's free monthly allowance. Raise it when you're ready to spend.

Prices change; check Google's current pricing pages before launch.

## Usage analytics

Anonymous events (page views, searches and what was typed, follow-ups, questions answered, details opened, and every click out to a restaurant by type) go to Cloudflare D1. No IP addresses, accounts or precise locations are stored. See [docs/ANALYTICS.md](docs/ANALYTICS.md) for the private stats URL and ready-made SQL.

## Swap the AI provider

Set `LLM_BASE_URL`, `LLM_MODEL` and `LLM_API_KEY` to any OpenAI-compatible chat endpoint (Groq, OpenRouter, Cloudflare Workers AI, OpenAI…). Every AI step has a keyword-based fallback, so the site keeps working if the model is slow or down.

## Before going public

- Review Google Maps Platform's attribution rules for showing Places data and reviews. Pickd shows reviewer names with quotes and a "from Google" note, but confirm against the current policy.
- DoorDash / Uber Eats buttons open a search in those apps; there's no public ordering API, so availability isn't guaranteed.

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
