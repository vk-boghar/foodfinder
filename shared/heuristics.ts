// Keyword-based review reading. Runs when no AI key is configured, and its quote
// checker guards the AI output too (a quote must really appear in a review).

import type { Place, Prefs, Quote, Signal, Signals } from './types';

/** `wins`: a negated phrase ("not oily") that beats the plain word it contains. */
interface Lexicon { re: RegExp; level: number; wins?: boolean }

const HEAT: Lexicon[] = [
  { re: /\b(not spicy|bland|no heat|too mild|very mild|not (too|very) spicy)\b/i, level: 1, wins: true },
  { re: /\b(mild|gentle heat|subtle spice)\b/i, level: 2 },
  { re: /\b(medium spic|nicely spiced|balanced spice|right amount of spice)\b/i, level: 3 },
  { re: /\b(spicy|good heat|real heat|kick|chili heat|green chil)/i, level: 4 },
  { re: /\b(very spicy|super spicy|fiery|extremely spicy|too spicy|andhra|burn)/i, level: 5 },
];
const OIL: Lexicon[] = [
  { re: /\b(not (too |very |at all )?(oily|greasy)|no oil|light|not heavy|zero oil|wasn'?t (oily|greasy)|no grease|zero pooled oil)\b/i, level: 1, wins: true },
  { re: /\b(a bit oily|slightly oily|little oily|bit greasy|a bit greasy)\b/i, level: 3, wins: true },
  { re: /\b(oily|greasy|swimming in oil|pool(ed|ing)? of oil|too much ghee|heavy on ghee|oil at the bottom)\b/i, level: 5 },
];
const TENDER: Lexicon[] = [
  { re: /\b(tough|chewy|rubbery|dry meat|overcooked meat)\b/i, level: 1 },
  { re: /\b(tender|juicy|succulent|soft meat)\b/i, level: 4 },
  { re: /\b(fall(s|ing)? off the bone|melt(s|ed)? in|fall-apart|super tender|so tender)\b/i, level: 5 },
];
const RICE: Lexicon[] = [
  { re: /\b(mushy|soggy|sticky rice|clumpy|overcooked rice)\b/i, level: 1 },
  { re: /\b(fluffy|separate grains?|long grain|fragrant rice|perfect rice|basmati)\b/i, level: 5 },
];
const PORTION: Lexicon[] = [
  { re: /\b(small portion|tiny portion|portion was small|not enough|skimpy|stingy)\b/i, level: 1 },
  { re: /\b(good portion|decent portion|fair portion)\b/i, level: 3 },
  { re: /\b(huge portion|big portion|generous|feeds two|enough for two|large portion|massive)\b/i, level: 5 },
];
const BONE_IN = /\b(bone-?in|on the bone|with bones?|off the bone)\b/i;
const BONELESS = /\bboneless\b/i;
const WAIT = /\b(long wait|waited|slow service|took (forever|long)|\d+\s*min(ute)?s? wait)\b/i;

function score(texts: string[], lex: Lexicon[]): Signal {
  let total = 0;
  let mentions = 0;
  for (const t of texts) {
    // Most specific (last) match wins within one review.
    let hit: number | null = null;
    for (const l of lex) {
      if (!l.re.test(t)) continue;
      hit = l.level;
      if (l.wins) break;
    }
    if (hit !== null) { total += hit; mentions += 1; }
  }
  return { level: mentions ? Math.round((total / mentions) * 10) / 10 : null, mentions };
}

/** Pull short snippets that mention food qualities; verbatim from the review. */
function pickQuotes(place: Place): Quote[] {
  const cues = /(spic|heat|oil|greas|tender|bone|rice|portion|salan|raita|flavor|flavour|fragrant)/i;
  const out: Quote[] = [];
  for (const r of place.reviews) {
    for (const sentence of r.text.split(/(?<=[.!?])\s+/)) {
      const s = sentence.trim();
      const words = s.split(/\s+/).length;
      if (words >= 4 && words <= 15 && cues.test(s)) { out.push({ text: s.replace(/^["“]|["”]$/g, ''), author: r.author }); break; }
    }
    if (out.length >= 2) break;
  }
  return out;
}

export function heuristicSignals(place: Place, prefs: Prefs): Signals {
  const texts = place.reviews.map((r) => r.text);
  const all = texts.join(' \n ');
  const proteinWord = prefs.protein === 'mutton' || prefs.protein === 'goat' ? 'goat|mutton' : prefs.protein ?? '';
  const mentionsBiryani = /biryani/i.test(all) || /biryani/i.test(place.name);
  let matchesDish: boolean | null;
  if (proteinWord) {
    const dishRe = new RegExp(`(${proteinWord})[^.]{0,40}biryani|biryani[^.]{0,40}(${proteinWord})`, 'i');
    matchesDish = dishRe.test(all) ? true : mentionsBiryani ? null : false;
  } else {
    matchesDish = mentionsBiryani ? true : null;
  }

  const heat = score(texts, HEAT);
  const oil = score(texts, OIL);
  const tenderness = score(texts, TENDER);
  const rice = score(texts, RICE);
  const portion = score(texts, PORTION);
  const boneIn = BONE_IN.test(all) ? true : BONELESS.test(all) ? false : null;
  const waitMentions = texts.filter((t) => WAIT.test(t)).length;

  const loved: string[] = [];
  const watch: string[] = [];
  if ((tenderness.level ?? 0) >= 4) loved.push('Tender meat');
  if ((rice.level ?? 0) >= 4) loved.push('Fragrant, separate rice');
  if ((portion.level ?? 0) >= 4) loved.push('Generous portions');
  if (oil.level !== null && oil.level <= 2) loved.push('Not greasy');
  if ((heat.level ?? 0) >= 4) loved.push('Real heat');
  if (oil.level !== null && oil.level >= 4) watch.push('Can be oily');
  if (waitMentions > 0) watch.push('Waits can run long');
  if (portion.level !== null && portion.level <= 2) watch.push('Smaller portions');
  if (heat.level !== null && heat.level <= 2 && (prefs.heat ?? 0) >= 4) watch.push('Milder than you asked');

  const bits: string[] = [];
  if (tenderness.level !== null && tenderness.level >= 4) bits.push('tender meat');
  if (heat.level !== null) bits.push(heat.level >= 4 ? 'real heat' : heat.level <= 2 ? 'gentle spice' : 'balanced spice');
  if (oil.level !== null) bits.push(oil.level <= 2 ? 'not greasy' : oil.level >= 4 ? 'on the oily side' : 'a little oily');
  if (rice.level !== null && rice.level >= 4) bits.push('fragrant rice');
  const summary = bits.length
    ? `Reviewers mention ${bits.slice(0, 3).join(', ')}.`
    : 'Reviews say little about the biryani itself.';

  return {
    matchesDish,
    heat, oil, tenderness, rice, portion,
    boneIn,
    waitMentions,
    summary,
    loved: loved.slice(0, 3),
    watch: watch.slice(0, 3),
    quotes: pickQuotes(place),
  };
}

const norm = (s: string) => s.toLowerCase().replace(/[“”"’']/g, '').replace(/\s+/g, ' ').trim();

/** Keep only quotes that really appear in one of the reviews. */
export function verifiedQuotes(quotes: unknown, place: Place): Quote[] {
  if (!Array.isArray(quotes)) return [];
  const out: Quote[] = [];
  for (const raw of quotes) {
    if (typeof raw !== 'string') continue;
    const text = raw.trim().replace(/^["“]|["”]$/g, '');
    if (text.length <= 8 || text.split(/\s+/).length > 20) continue;
    // Must match whole words: no quotes that stop halfway through a word.
    const pattern = new RegExp(`(?<![a-z])${norm(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z])`);
    const review = place.reviews.find((r) => pattern.test(norm(r.text)));
    if (review) out.push({ text, author: review.author });
    if (out.length >= 2) break;
  }
  return out;
}

/** A signal is shown as a bar only when enough reviews mention it. */
export const MIN_MENTIONS = 2;
