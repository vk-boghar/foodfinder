// POST /api/track — page views and clicks out to restaurants, sent by the
// browser with navigator.sendBeacon. Anonymous; see docs/ANALYTICS.md.

import type { TrackEvent } from '../../shared/types';
import { logEvent } from '../_lib/analytics';
import type { Env } from '../_lib/env';
import { clientIp, json, readJson } from '../_lib/http';
import { allow } from '../_lib/ratelimit';

const TYPES = new Set(['page_view', 'outbound', 'question_answered', 'questions_skipped', 'details_opened', 'voice_used']);

export const onRequestPost: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  const e = await readJson<TrackEvent>(request, 4000);
  if (!e || !TYPES.has(e.type)) return json({ ok: false }, 400);
  if (!allow(`${clientIp(request)}:track`, 200, 10 * 60_000)) return json({ ok: false }, 429);
  const meta = e.meta && typeof e.meta === 'object' ? e.meta : undefined;
  const referrer = e.type === 'page_view' ? request.headers.get('referer') ?? undefined : undefined;
  waitUntil(logEvent(env, {
    type: e.type,
    session: e.session,
    placeId: e.placeId,
    placeName: e.placeName,
    action: e.action,
    demo: e.placeId?.startsWith('demo-') ?? false,
    meta: referrer ? { ...meta, referrer: referrer.slice(0, 200) } : meta,
  }));
  return json({ ok: true });
};
