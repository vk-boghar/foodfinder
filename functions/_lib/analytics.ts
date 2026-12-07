// Anonymous usage events in Cloudflare D1. No IP addresses, no accounts.
// "session" is a random id the browser makes per tab, so we can count journeys.

import type { Env } from './env';
import { clip } from './http';

export interface EventRow {
  type: string;
  session?: string;
  query?: string;
  location?: string;
  placeId?: string;
  placeName?: string;
  action?: string;
  results?: number;
  demo?: boolean;
  meta?: Record<string, unknown>;
}

export async function logEvent(env: Env, e: EventRow): Promise<void> {
  if (!env.DB) return;
  try {
    await env.DB.prepare(
      `INSERT INTO events (type, session, query, location, place_id, place_name, action, results, demo, meta)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`,
    )
      .bind(
        clip(e.type, 32) ?? 'unknown',
        clip(e.session, 64) ?? null,
        clip(e.query, 300) ?? null,
        clip(e.location, 120) ?? null,
        clip(e.placeId, 200) ?? null,
        clip(e.placeName, 200) ?? null,
        clip(e.action, 40) ?? null,
        typeof e.results === 'number' ? e.results : null,
        e.demo ? 1 : 0,
        e.meta ? JSON.stringify(e.meta).slice(0, 1000) : null,
      )
      .run();
  } catch (err) {
    // Analytics must never break the product.
    console.warn('analytics write failed', String(err));
  }
}

/** Count of real (non-demo) searches since midnight UTC, for the daily cost cap. */
export async function searchesToday(env: Env): Promise<number> {
  if (!env.DB) return 0;
  try {
    const row = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM events WHERE type = 'search' AND demo = 0 AND ts >= strftime('%Y-%m-%dT00:00:00Z', 'now')`,
    ).first<{ n: number }>();
    return row?.n ?? 0;
  } catch {
    return 0;
  }
}
