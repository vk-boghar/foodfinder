// GET /api/stats?key=YOUR_STATS_KEY[&days=30][&includeDemo=1] — private usage numbers as JSON.
// Returns 404 without the right key so the endpoint isn't discoverable.

import type { Env } from '../_lib/env';
import { json } from '../_lib/http';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  if (!env.STATS_KEY || url.searchParams.get('key') !== env.STATS_KEY) return new Response('Not found', { status: 404 });
  if (!env.DB) return json({ error: 'No D1 database bound (binding name DB).' }, 500);
  const days = Math.min(365, Math.max(1, Number(url.searchParams.get('days') ?? '30') || 30));
  const since = `-${days} days`;
  const maxDemo = url.searchParams.get('includeDemo') === '1' ? 1 : 0;
  const db = env.DB;
  const all = async <T>(sql: string) => (await db.prepare(sql).bind(since, maxDemo).all<T>()).results;

  const [totals, daily, topQueries, outboundByAction, topRestaurants, funnel, locations] = await Promise.all([
    all(`SELECT type, COUNT(*) AS n, COUNT(DISTINCT session) AS sessions FROM events
         WHERE ts >= strftime('%Y-%m-%dT%H:%M:%SZ', 'now', ?1) AND demo <= ?2 GROUP BY type ORDER BY n DESC`),
    all(`SELECT substr(ts, 1, 10) AS day,
           SUM(type = 'page_view') AS page_views, SUM(type = 'search') AS searches,
           SUM(type = 'followup') AS followups, SUM(type = 'outbound') AS outbound_clicks
         FROM events WHERE ts >= strftime('%Y-%m-%dT%H:%M:%SZ', 'now', ?1) AND demo <= ?2
         GROUP BY day ORDER BY day`),
    all(`SELECT lower(query) AS query, COUNT(*) AS n FROM events
         WHERE type = 'search' AND demo <= ?2 AND ts >= strftime('%Y-%m-%dT%H:%M:%SZ', 'now', ?1)
         GROUP BY lower(query) ORDER BY n DESC LIMIT 50`),
    all(`SELECT action, COUNT(*) AS n FROM events
         WHERE type = 'outbound' AND demo <= ?2 AND ts >= strftime('%Y-%m-%dT%H:%M:%SZ', 'now', ?1)
         GROUP BY action ORDER BY n DESC`),
    all(`SELECT place_name, COUNT(*) AS clicks, COUNT(DISTINCT session) AS sessions FROM events
         WHERE type = 'outbound' AND demo <= ?2 AND ts >= strftime('%Y-%m-%dT%H:%M:%SZ', 'now', ?1)
         GROUP BY place_id ORDER BY clicks DESC LIMIT 25`),
    all(`SELECT COUNT(DISTINCT CASE WHEN type = 'page_view' THEN session END) AS visited,
                COUNT(DISTINCT CASE WHEN type = 'search' THEN session END) AS searched,
                COUNT(DISTINCT CASE WHEN type = 'details_opened' THEN session END) AS opened_details,
                COUNT(DISTINCT CASE WHEN type = 'outbound' THEN session END) AS went_to_restaurant
         FROM events WHERE ts >= strftime('%Y-%m-%dT%H:%M:%SZ', 'now', ?1) AND demo <= ?2`),
    all(`SELECT location, COUNT(*) AS n FROM events
         WHERE type = 'search' AND demo <= ?2 AND ts >= strftime('%Y-%m-%dT%H:%M:%SZ', 'now', ?1)
         GROUP BY location ORDER BY n DESC LIMIT 25`),
  ]);

  return json({ days, includeDemo: maxDemo === 1, totals, daily, funnel: funnel[0] ?? {}, topQueries, outboundByAction, topRestaurants, locations });
};
