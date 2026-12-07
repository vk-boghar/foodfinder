// POST /api/search — understand the craving, run ONE Places search, read the
// reviews, and return analysed candidates. Ranking and questions happen in the
// browser (shared/engine.ts) so answering a question never costs a new search.

import { DEMO_ORIGIN, DEMO_PLACES } from '../../shared/demo';
import { BAY_AREA_CENTER, driveMinutes, haversineMi } from '../../shared/geo';
import { parseCraving } from '../../shared/parse';
import type { Candidate, Place, Prefs, SearchRequest, SearchResponse } from '../../shared/types';
import { analyze, interpret, mergePrefs } from '../_lib/ai';
import { logEvent, searchesToday } from '../_lib/analytics';
import type { Env } from '../_lib/env';
import { clientIp, clip, json, readJson } from '../_lib/http';
import { geocode, textSearch } from '../_lib/places';
import { allow } from '../_lib/ratelimit';

const MAX_MILES = 40;

export const onRequestPost: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  const body = await readJson<SearchRequest>(request);
  const text = clip(body?.text, 300);
  if (!body || !text) return json({ error: 'Tell me what you are craving.' }, 400);
  if (!allow(`${clientIp(request)}:search`, 12, 10 * 60_000)) {
    return json({ error: "You're searching quickly! Give it a minute and try again." }, 429);
  }

  const demo = !env.GOOGLE_MAPS_KEY;

  // 1. Preferences: reuse what the browser already knows on a re-search, else interpret.
  let prefs: Prefs;
  if (body.prefs && typeof body.prefs === 'object' && typeof body.prefs.dish === 'string') {
    prefs = mergePrefs(parseCraving('', { mode: 'any', dish: 'biryani' }), body.prefs).prefs;
  } else {
    const result = await interpret(env, text);
    if (result.offTopic) return json({ error: "I only know biryani for now. Tell me what kind you're craving." }, 200);
    prefs = result.prefs;
  }
  const locText = clip(body.locationText, 80);
  if (locText) prefs.locationText = locText;

  // 2. Where to search from.
  let origin: { lat: number; lng: number; label: string };
  let places: Place[];
  if (demo) {
    origin = DEMO_ORIGIN;
    places = DEMO_PLACES;
  } else {
    const cap = Number(env.DAILY_SEARCH_CAP ?? '40') || 40;
    if ((await searchesToday(env)) >= cap) {
      return json({ error: "Pickd has hit today's search limit (it's free, so we cap costs). Please try again tomorrow." }, 503);
    }
    const hasGps = typeof body.lat === 'number' && typeof body.lng === 'number' && Math.abs(body.lat) <= 90 && Math.abs(body.lng) <= 180;
    if (prefs.locationText) {
      origin = (await geocode(env, prefs.locationText)) ?? (hasGps ? { lat: body.lat!, lng: body.lng!, label: 'your location' } : BAY_AREA_CENTER);
    } else if (hasGps) {
      origin = { lat: body.lat!, lng: body.lng!, label: 'your location' };
    } else {
      return json({ error: 'need_location' }, 200);
    }
    const query = prefs.locationText ? `${prefs.dish} in ${origin.label}` : prefs.dish;
    try {
      places = await textSearch(env, query, origin);
    } catch (err) {
      console.error(String(err));
      return json({ error: 'The restaurant search is having trouble right now. Please try again in a moment.' }, 502);
    }
  }

  // 3. Distance, then read the reviews (one AI call for all places).
  const nearby = places
    .map((p) => {
      const distanceMi = haversineMi(origin.lat, origin.lng, p.lat, p.lng);
      return { ...p, distanceMi: Math.round(distanceMi * 10) / 10, minutes: driveMinutes(distanceMi) };
    })
    .filter((p) => p.distanceMi <= MAX_MILES);
  const signals = await analyze(env, nearby, prefs);
  const candidates: Candidate[] = nearby.map((p) => ({ ...p, reviews: [], signals: signals.get(p.id)! }));

  waitUntil(logEvent(env, {
    type: 'search',
    session: body.session,
    query: text,
    // City-level only: never store precise GPS.
    location: origin.label === 'your location' ? `gps ~${origin.lat.toFixed(1)},${origin.lng.toFixed(1)}` : origin.label,
    results: candidates.length,
    demo,
    meta: { dish: prefs.dish, mode: prefs.mode },
  }));

  const res: SearchResponse = { prefs, origin, candidates, demo };
  return json(res);
};
