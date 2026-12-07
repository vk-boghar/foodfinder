// The three AI jobs. Each is one small, cheap call with strict JSON output, and
// each has a no-AI fallback so the site keeps working if the model is down.

import { MIN_MENTIONS, heuristicSignals, verifiedQuotes } from '../../shared/heuristics';
import { dishQuery, parseCraving } from '../../shared/parse';
import type { Answer, Candidate, Place, Prefs, Signal, Signals } from '../../shared/types';
import type { Env } from './env';
import { chatJson } from './llm';

// ---------- 1. Understand the craving ----------

const INTERPRET_SYSTEM = `You turn a food craving into search preferences for a biryani finder in the San Francisco Bay Area.
Return JSON only with these optional keys (omit anything the person did not say):
style (e.g. "Hyderabadi","Ambur","Dindigul","Lucknowi","Kolkata","Malabar","Donne","Arcot"),
protein ("goat","mutton","chicken","lamb","veg","egg","shrimp","fish","beef","paneer"),
heat (1 mild to 5 very hot), oil ("light" if they want it not oily),
mode ("pickup","delivery","dinein"), partySize (number), locationText (a city or neighborhood they named),
boneIn (true/false), maxMinutes (number), extras (array of short phrases for other wishes, e.g. "big portions","open late","easy parking"),
needsNewSearch (true if the dish, protein, style or location changed compared with the current preferences).
If the message is not about food at all, return {"offTopic":true}.`;

const PROTEINS = ['goat', 'mutton', 'chicken', 'lamb', 'veg', 'egg', 'shrimp', 'fish', 'beef', 'paneer'];
const MODES = ['pickup', 'delivery', 'dinein'];

/** Merge model output into prefs, field by field, ignoring anything malformed. */
export function mergePrefs(base: Prefs, raw: unknown): { prefs: Prefs; needsNewSearch: boolean; offTopic: boolean } {
  const out: Prefs = { ...base, extras: base.extras ? [...base.extras] : undefined };
  if (!raw || typeof raw !== 'object') return { prefs: out, needsNewSearch: false, offTopic: false };
  const r = raw as Record<string, unknown>;
  const str = (v: unknown, max = 40) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
  const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : undefined);

  const style = str(r.style); if (style) out.style = style;
  const protein = str(r.protein)?.toLowerCase(); if (protein && PROTEINS.includes(protein)) out.protein = protein as Prefs['protein'];
  const heat = num(r.heat, 1, 5); if (heat !== undefined) out.heat = heat;
  if (r.oil === 'light') out.oil = 'light';
  const mode = str(r.mode)?.toLowerCase(); if (mode && MODES.includes(mode)) out.mode = mode as Prefs['mode'];
  const party = num(r.partySize, 1, 40); if (party !== undefined) out.partySize = Math.round(party);
  const loc = str(r.locationText, 60); if (loc) out.locationText = loc;
  if (typeof r.boneIn === 'boolean') out.boneIn = r.boneIn;
  const mins = num(r.maxMinutes, 5, 90); if (mins !== undefined) out.maxMinutes = Math.round(mins);
  if (Array.isArray(r.extras)) {
    const extras = r.extras.map((e) => str(e, 30)).filter((e): e is string => Boolean(e)).slice(0, 5);
    if (extras.length) out.extras = Array.from(new Set([...(out.extras ?? []), ...extras]));
  }
  out.dish = dishQuery(out);
  const changed = out.dish !== base.dish || (out.locationText ?? '') !== (base.locationText ?? '');
  // Only a real change of dish or place costs a new (paid) search; the model's own flag is ignored.
  return { prefs: out, needsNewSearch: changed, offTopic: r.offTopic === true };
}

export async function interpret(env: Env, text: string, current?: Prefs): Promise<{ prefs: Prefs; needsNewSearch: boolean; offTopic: boolean }> {
  // Rules first: free, instant, and a safety net for whatever the model misses.
  const ruled = parseCraving(text, current);
  const raw = await chatJson(
    env,
    INTERPRET_SYSTEM,
    JSON.stringify({ message: text, currentPreferences: current ?? null }),
    { maxTokens: 250, timeoutMs: 8000 },
  );
  const merged = raw ? mergePrefs(ruled, raw) : { prefs: ruled, offTopic: false };
  const changed = !current || merged.prefs.dish !== current.dish || (merged.prefs.locationText ?? '') !== (current.locationText ?? '');
  return { prefs: merged.prefs, needsNewSearch: changed, offTopic: merged.offTopic };
}

// ---------- 2. Read the reviews ----------

const ANALYZE_SYSTEM = `You read Google reviews of restaurants and extract facts about ONE dish the customer wants.
Use only what the reviews say. Never invent. For each place return:
- serves: true if reviews/name show they serve the wanted dish (protein + biryani), false if reviews show they don't, null if unclear
- heat, oil, tender, rice, portion: each [level, mentions] where level is 1-5 (or null) and mentions = how many reviews talk about it.
  heat 1 mild..5 very hot. oil 1 light/not greasy..5 very oily. tender 1 tough..5 falls off the bone. rice 1 mushy..5 long separate fragrant grains. portion 1 small..5 huge.
- boneIn: true, false or null
- waits: number of reviews complaining about waits
- summary: max 25 words about the wanted dish, plain and specific
- loved: up to 3 items, max 5 words each
- watch: up to 3 items, max 5 words each (real downsides only)
- quotes: up to 2 EXACT substrings copied from the reviews, 4-15 words, about the dish
Return JSON: {"places":[{"id":"...","serves":...,"heat":[..],"oil":[..],"tender":[..],"rice":[..],"portion":[..],"boneIn":...,"waits":0,"summary":"...","loved":[],"watch":[],"quotes":[]}]}`;

function toSignal(v: unknown, fallback: Signal): Signal {
  if (!Array.isArray(v)) return fallback;
  const [level, mentions] = v;
  const m = typeof mentions === 'number' && Number.isFinite(mentions) ? Math.max(0, Math.round(mentions)) : 0;
  const l = typeof level === 'number' && Number.isFinite(level) ? Math.min(5, Math.max(1, level)) : null;
  return { level: l, mentions: l === null ? 0 : m };
}

const shortList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((x) => x.trim().slice(0, 40)).slice(0, 3) : []);

/** Combine model output with the keyword reading. The model wins where it has evidence. */
export function mergeSignals(place: Place, raw: Record<string, unknown> | undefined, fallback: Signals): Signals {
  if (!raw) return fallback;
  const quotes = verifiedQuotes(raw.quotes, place);
  const summary = typeof raw.summary === 'string' && raw.summary.trim() ? raw.summary.trim().slice(0, 220) : fallback.summary;
  const loved = shortList(raw.loved);
  const watch = shortList(raw.watch);
  return {
    matchesDish: raw.serves === true ? true : raw.serves === false ? false : fallback.matchesDish,
    heat: toSignal(raw.heat, fallback.heat),
    oil: toSignal(raw.oil, fallback.oil),
    tenderness: toSignal(raw.tender, fallback.tenderness),
    rice: toSignal(raw.rice, fallback.rice),
    portion: toSignal(raw.portion, fallback.portion),
    boneIn: typeof raw.boneIn === 'boolean' ? raw.boneIn : fallback.boneIn,
    waitMentions: typeof raw.waits === 'number' ? Math.max(0, Math.round(raw.waits)) : fallback.waitMentions,
    summary,
    loved: loved.length ? loved : fallback.loved,
    watch: watch.length ? watch : fallback.watch,
    quotes: quotes.length ? quotes : fallback.quotes,
  };
}

export async function analyze(env: Env, places: Place[], prefs: Prefs): Promise<Map<string, Signals>> {
  const fallback = new Map(places.map((p) => [p.id, heuristicSignals(p, prefs)]));
  if (!places.length) return fallback;
  const payload = {
    wantedDish: [prefs.style, prefs.protein, 'biryani'].filter(Boolean).join(' '),
    places: places.map((p) => ({ id: p.id, name: p.name, reviews: p.reviews.map((r) => r.text.slice(0, 450)) })),
  };
  const raw = await chatJson(env, ANALYZE_SYSTEM, JSON.stringify(payload), { maxTokens: 4000, timeoutMs: 25_000 });
  const list = raw && typeof raw === 'object' && Array.isArray((raw as { places?: unknown }).places)
    ? ((raw as { places: Record<string, unknown>[] }).places)
    : [];
  const byId = new Map(list.filter((x) => x && typeof x.id === 'string').map((x) => [x.id as string, x]));
  const out = new Map<string, Signals>();
  for (const p of places) out.set(p.id, mergeSignals(p, byId.get(p.id), fallback.get(p.id)!));
  return out;
}

// ---------- 3. Answer follow-up questions ----------

const ANSWER_SYSTEM = `You are Pickd, a warm, concise biryani concierge. Answer the person's follow-up about the restaurants below using ONLY the data given.
If the data doesn't say, say the reviews don't mention it. Max 60 words. No markdown.
Return JSON: {"text":"...","compare":[{"id":"place id","value":0-100,"note":"max 4 words"}],"suggestions":["max 3 short follow-up questions"],"patch":{optional preference changes, same keys as: protein, style, heat, oil, mode, maxMinutes, boneIn, partySize, locationText},"needsNewSearch":false}
Include compare (2-4 rows) only when the question compares places. Use patch only if they asked to change what they want.`;

function compactCandidate(c: Candidate) {
  const s = c.signals;
  const lv = (x: Signal) => (x.level !== null && x.mentions >= MIN_MENTIONS ? `${x.level}/5 (${x.mentions} reviews)` : 'unknown');
  return {
    id: c.id, name: c.name, minutes: c.minutes, rating: c.rating, reviews: c.ratingCount, price: c.priceLevel,
    openNow: c.openNow, hours: c.hoursToday, delivery: c.delivery, takeout: c.takeout,
    heat: lv(s.heat), oil: lv(s.oil), tenderness: lv(s.tenderness), rice: lv(s.rice), portion: lv(s.portion),
    boneIn: s.boneIn, waitComplaints: s.waitMentions, summary: s.summary, loved: s.loved, watch: s.watch,
  };
}

export async function answer(env: Env, question: string, prefs: Prefs, cands: Candidate[]): Promise<Answer> {
  const top = cands.slice(0, 6);
  const raw = await chatJson(
    env,
    ANSWER_SYSTEM,
    JSON.stringify({ question, preferences: prefs, restaurants: top.map(compactCandidate) }),
    { maxTokens: 500, timeoutMs: 12_000 },
  );
  if (!raw || typeof raw !== 'object') return fallbackAnswer(question, prefs, top);
  const r = raw as Record<string, unknown>;
  const names = new Map(top.map((c) => [c.id, c.name]));
  const compare = Array.isArray(r.compare)
    ? r.compare
        .filter((x): x is { id: string; value: number; note?: string } => !!x && typeof x.id === 'string' && names.has(x.id) && typeof x.value === 'number')
        .slice(0, 4)
        .map((x) => ({ id: x.id, name: names.get(x.id)!, value: Math.min(100, Math.max(0, x.value)), note: typeof x.note === 'string' ? x.note.slice(0, 30) : '' }))
    : undefined;
  const merged = r.patch ? mergePrefs(prefs, r.patch) : null;
  return {
    text: typeof r.text === 'string' ? r.text.slice(0, 500) : "Sorry, I couldn't work that out from the reviews.",
    compare: compare?.length ? compare : undefined,
    suggestions: shortList(r.suggestions).map((s) => s.slice(0, 60)),
    patch: merged ? merged.prefs : undefined,
    needsNewSearch: merged ? merged.needsNewSearch : false,
  };
}

/** No-AI answers for the most common comparisons. */
export function fallbackAnswer(question: string, prefs: Prefs, cands: Candidate[]): Answer {
  const q = question.toLowerCase();
  const by = (pick: (c: Candidate) => Signal, label: string, unit: string) => {
    const rows = cands
      .filter((c) => pick(c).level !== null && pick(c).mentions >= MIN_MENTIONS)
      .sort((a, b) => (pick(b).level as number) - (pick(a).level as number))
      .slice(0, 4);
    if (!rows.length) return { text: `The reviews don't say much about ${label} for these places.` };
    return {
      text: `${rows[0].name.replace(/ \(demo\)$/, '')} comes out on top for ${label}, based on ${pick(rows[0]).mentions} reviews.`,
      compare: rows.map((c) => ({ id: c.id, name: c.name, value: Math.round(((pick(c).level as number) / 5) * 100), note: `${pick(c).level}/5 ${unit}` })),
    };
  };
  if (/portion|big|huge|feeds|share/.test(q)) return by((c) => c.signals.portion, 'portion size', 'portion');
  if (/spic|hot|heat/.test(q)) return by((c) => c.signals.heat, 'heat', 'heat');
  if (/rice/.test(q)) return by((c) => c.signals.rice, 'rice', 'rice');
  if (/tender|meat|soft/.test(q)) return by((c) => c.signals.tenderness, 'tender meat', 'tender');
  if (/oil|greas|light/.test(q)) {
    const rows = cands.filter((c) => c.signals.oil.level !== null && c.signals.oil.mentions >= MIN_MENTIONS).sort((a, b) => (a.signals.oil.level as number) - (b.signals.oil.level as number)).slice(0, 4);
    if (!rows.length) return { text: "Reviews don't mention oil much for these places." };
    return { text: `${rows[0].name.replace(/ \(demo\)$/, '')} is the least oily, based on ${rows[0].signals.oil.mentions} reviews.`, compare: rows.map((c) => ({ id: c.id, name: c.name, value: Math.round(((6 - (c.signals.oil.level as number)) / 5) * 100), note: (c.signals.oil.level as number) <= 2 ? 'light' : 'oilier' })) };
  }
  if (/fast|quick|close|near/.test(q)) {
    const rows = [...cands].sort((a, b) => a.minutes - b.minutes).slice(0, 4);
    return { text: `${rows[0].name.replace(/ \(demo\)$/, '')} is the closest, about ${rows[0].minutes} min away.`, compare: rows.map((c) => ({ id: c.id, name: c.name, value: Math.round(100 - Math.min(90, c.minutes * 2.5)), note: `${c.minutes} min` })) };
  }
  const parsed = parseCraving(question, prefs);
  const changed = parsed.dish !== prefs.dish || (parsed.locationText ?? '') !== (prefs.locationText ?? '');
  if (changed) return { text: 'Got it, searching again with that.', patch: parsed, needsNewSearch: true };
  return { text: "I can compare portions, heat, oil, rice, tenderness or distance. Try asking about one of those.", suggestions: ['Which has the biggest portion?', 'Which is least oily?', 'Which is closest?'] };
}
