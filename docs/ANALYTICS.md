# Usage analytics

Pickd records anonymous events in a Cloudflare D1 database (`pickd-analytics`, table `events`). Nothing is shown on the site.

**Not stored:** IP addresses, names, accounts, precise locations. GPS searches are stored rounded to one decimal place (about 11 km). The session id is a random value per browser tab.

## Events

| type | When | Useful fields |
|---|---|---|
| `page_view` | Site opened | `meta.referrer` |
| `search` | A new paid search ran | `query` (what they typed/said), `location`, `results`, `meta.dish`, `meta.mode` |
| `refine` | Free-text reply to a question | `query`, `meta.newSearch` |
| `question_answered` | Tapped an option | `action` = `questionId:optionId` |
| `questions_skipped` | Tapped "skip questions" | |
| `followup` | Asked a follow-up after picks | `query` |
| `details_opened` | Opened a restaurant | `place_id`, `place_name` |
| `outbound` | Clicked out to a restaurant | `action` = `call` · `website` · `directions` · `doordash` · `ubereats`, `place_name` |
| `voice_used` | Tapped the mic | |

Demo-mode activity is flagged `demo = 1` and excluded from stats by default.

## Private stats URL

```
https://YOUR-SITE.pages.dev/api/stats?key=YOUR_STATS_KEY&days=30
```

Returns JSON with totals, a per-day series (page views, searches, follow-ups, outbound clicks), the funnel (visited → searched → opened details → went to a restaurant), top 50 searches, top locations, outbound clicks by type, and the most-clicked restaurants. Without the right key it returns 404. Add `&includeDemo=1` to include demo traffic.

That JSON can feed a dashboard later (a Claude Data artifact, a Google Sheet via Apps Script, Grafana, etc.).

## Ad-hoc SQL

```bash
npx wrangler d1 execute pickd-analytics --remote --command "SQL HERE"
```

Searches per day:
```sql
SELECT substr(ts,1,10) AS day, COUNT(*) AS searches
FROM events WHERE type='search' AND demo=0 GROUP BY day ORDER BY day DESC LIMIT 30;
```

What people search for:
```sql
SELECT lower(query) AS query, COUNT(*) AS n
FROM events WHERE type='search' AND demo=0 GROUP BY 1 ORDER BY n DESC LIMIT 50;
```

How often we send people to restaurants, by channel:
```sql
SELECT action, COUNT(*) AS clicks, COUNT(DISTINCT session) AS sessions
FROM events WHERE type='outbound' AND demo=0 GROUP BY action ORDER BY clicks DESC;
```

Searches that led to a restaurant click (conversion):
```sql
SELECT ROUND(100.0 * COUNT(DISTINCT o.session) / COUNT(DISTINCT s.session), 1) AS pct_searches_converted
FROM events s LEFT JOIN events o ON o.session = s.session AND o.type = 'outbound'
WHERE s.type = 'search' AND s.demo = 0;
```

Which questions people answer, and how:
```sql
SELECT action, COUNT(*) AS n FROM events WHERE type='question_answered' GROUP BY action ORDER BY n DESC;
```

Searches with no results (gaps in coverage):
```sql
SELECT query, location, ts FROM events WHERE type='search' AND results = 0 ORDER BY ts DESC LIMIT 50;
```

## Free plan limits

Each visit writes only a handful of rows, which fits comfortably inside Cloudflare D1's free plan at hobby scale. Check Cloudflare's D1 pricing page for the current limits.
