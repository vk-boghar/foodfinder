import { describe, expect, it } from 'vitest';
import { analyze, fallbackAnswer, interpret, mergePrefs, mergeSignals } from '../functions/_lib/ai';
import { chatJson, parseJsonLoose } from '../functions/_lib/llm';
import { hoursToday, mapPlace, textSearch } from '../functions/_lib/places';
import { allow } from '../functions/_lib/ratelimit';
import { DEMO_ORIGIN, DEMO_PLACES } from '../shared/demo';
import { driveMinutes, haversineMi } from '../shared/geo';
import { heuristicSignals } from '../shared/heuristics';
import { waysToOrder } from '../shared/links';
import { parseCraving } from '../shared/parse';
import type { Candidate } from '../shared/types';

const fakeFetch = (body: unknown, capture?: (url: string, init?: RequestInit) => void) =>
  (async (url: string, init?: RequestInit) => {
    capture?.(String(url), init);
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as unknown as typeof fetch;

describe('LLM plumbing', () => {
  it('parses JSON wrapped in code fences or chatter', () => {
    expect(parseJsonLoose('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseJsonLoose('Sure! {"a":2} hope that helps')).toEqual({ a: 2 });
    expect(parseJsonLoose('nope')).toBeNull();
  });

  it('returns null without a key (so callers fall back)', async () => {
    expect(await chatJson({}, 's', 'u')).toBeNull();
  });

  it('sends an OpenAI-compatible request', async () => {
    let seen: { url: string; body: Record<string, unknown> } | null = null;
    const res = await chatJson({ LLM_API_KEY: 'k' }, 'sys', 'user', {
      fetcher: fakeFetch({ choices: [{ message: { content: '{"ok":true}' } }] }, (url, init) => { seen = { url, body: JSON.parse(String(init?.body)) }; }),
    });
    expect(res).toEqual({ ok: true });
    expect(seen!.url).toContain('/chat/completions');
    expect(seen!.body.model).toBe('gemini-2.5-flash-lite');
  });
});

describe('interpret without AI', () => {
  it('falls back to the rule parser and asks for a search', async () => {
    const r = await interpret({}, 'spicy goat biryani in Dublin');
    expect(r.prefs.protein).toBe('goat');
    expect(r.prefs.locationText).toBe('Dublin');
    expect(r.needsNewSearch).toBe(true);
  });

  it('a reply that changes nothing does not trigger a paid search', async () => {
    const current = parseCraving('spicy goat biryani in Dublin');
    const r = await interpret({}, 'needs easy parking', current);
    expect(r.needsNewSearch).toBe(false);
    expect(r.prefs.extras).toContain('easy parking');
  });
});

describe('mergePrefs', () => {
  it('ignores malformed model output', () => {
    const base = parseCraving('goat biryani');
    const { prefs } = mergePrefs(base, { protein: 'dinosaur', heat: 99, mode: 'teleport', partySize: 'lots' });
    expect(prefs.protein).toBe('goat');
    expect(prefs.heat).toBe(5);
    expect(prefs.mode).toBe('any');
    expect(prefs.partySize).toBeUndefined();
  });

  it('flags a new search when the meat changes', () => {
    const base = parseCraving('goat biryani');
    expect(mergePrefs(base, { protein: 'chicken' }).needsNewSearch).toBe(true);
    expect(mergePrefs(base, { heat: 2 }).needsNewSearch).toBe(false);
  });
});

describe('review analysis merge', () => {
  const ember = DEMO_PLACES[0];
  const prefs = parseCraving('goat biryani');
  const fb = heuristicSignals(ember, prefs);

  it('drops invented quotes and clamps levels', () => {
    const s = mergeSignals(ember, { serves: true, heat: [9, 3], oil: [null, 4], quotes: ['totally made up quote here', 'Not oily at all.'] }, fb);
    expect(s.heat).toEqual({ level: 5, mentions: 3 });
    expect(s.oil).toEqual({ level: null, mentions: 0 });
    expect(s.quotes.map((q) => q.text)).toEqual(['Not oily at all.']);
  });

  it('uses keyword reading when the model is unavailable', async () => {
    const m = await analyze({}, [ember], prefs);
    expect(m.get(ember.id)).toEqual(fb);
  });
});

describe('fallback answers', () => {
  const prefs = parseCraving('goat biryani');
  const cands: Candidate[] = DEMO_PLACES.map((p) => {
    const mi = haversineMi(DEMO_ORIGIN.lat, DEMO_ORIGIN.lng, p.lat, p.lng);
    return { ...p, distanceMi: mi, minutes: driveMinutes(mi), signals: heuristicSignals(p, prefs) };
  });

  it('compares portions with bars', () => {
    const a = fallbackAnswer('which one has the biggest portion?', prefs, cands);
    expect(a.compare?.length).toBeGreaterThan(0);
    expect(a.text).toContain('Saffron Lane');
  });

  it('turns "make it chicken" into a new search', () => {
    const a = fallbackAnswer('actually make it chicken', prefs, cands);
    expect(a.needsNewSearch).toBe(true);
    expect(a.patch?.protein).toBe('chicken');
  });
});

describe('Places mapping', () => {
  it('maps the API shape and skips closed businesses', () => {
    const p = mapPlace({
      id: 'abc', displayName: { text: 'Test Kitchen' }, location: { latitude: 37.5, longitude: -122 }, rating: 4.5,
      priceLevel: 'PRICE_LEVEL_MODERATE', currentOpeningHours: { openNow: true }, delivery: true,
      reviews: [{ rating: 5, text: { text: 'Great goat biryani' }, authorAttribution: { displayName: 'A. Reviewer' } }],
    });
    expect(p).toMatchObject({ id: 'abc', name: 'Test Kitchen', priceLevel: 2, openNow: true, delivery: true });
    expect(p?.reviews[0]).toMatchObject({ text: 'Great goat biryani', author: 'A. Reviewer' });
    expect(mapPlace({ id: 'x', displayName: { text: 'Gone' }, location: { latitude: 1, longitude: 1 }, businessStatus: 'CLOSED_PERMANENTLY' })).toBeNull();
  });

  it('sends one Text Search with a field mask and location bias', async () => {
    let headers: Record<string, string> = {};
    let body: Record<string, unknown> = {};
    await textSearch({ GOOGLE_MAPS_KEY: 'key' }, 'goat biryani', { lat: 37.6, lng: -121.8 },
      fakeFetch({ places: [] }, (_u, init) => { headers = init?.headers as Record<string, string>; body = JSON.parse(String(init?.body)); }));
    expect(headers['X-Goog-FieldMask']).toContain('places.reviews');
    expect(body.textQuery).toBe('goat biryani');
    expect(body.pageSize).toBe(20);
  });

  it("picks today's hours line", () => {
    const monday = new Date('2026-12-07T20:00:00Z'); // Monday in Pacific time
    expect(hoursToday(['Monday: 11:00 AM – 10:00 PM', 'Tuesday: Closed'], monday)).toBe('11:00 AM – 10:00 PM');
  });
});

describe('ways to order', () => {
  const prefs = parseCraving('goat biryani pickup');
  const c: Candidate = { ...DEMO_PLACES[0], distanceMi: 5, minutes: 14, signals: heuristicSignals(DEMO_PLACES[0], prefs) };

  it('offers phone, website, directions and delivery searches, with one best option', () => {
    const ways = waysToOrder(c, prefs);
    expect(ways.map((w) => w.kind)).toEqual(['call', 'website', 'directions', 'doordash', 'ubereats']);
    expect(ways.filter((w) => w.best)).toHaveLength(1);
    expect(ways[0].href).toBe('tel:5550100101');
    expect(ways.find((w) => w.kind === 'doordash')!.href).toContain('doordash.com/search/store/');
  });

  it('hides delivery apps when the place does not deliver', () => {
    const ways = waysToOrder({ ...c, delivery: false }, prefs);
    expect(ways.some((w) => w.kind === 'doordash')).toBe(false);
  });
});

describe('rate limit', () => {
  it('blocks after the limit within the window', () => {
    const key = `t-${Math.random()}`;
    expect(allow(key, 2, 1000, 0)).toBe(true);
    expect(allow(key, 2, 1000, 1)).toBe(true);
    expect(allow(key, 2, 1000, 2)).toBe(false);
    expect(allow(key, 2, 1000, 2000)).toBe(true);
  });
});
