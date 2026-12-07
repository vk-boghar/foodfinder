// The decision engine. Deterministic and free to run: it ranks the places the
// search found, decides whether a question is worth asking (built only from what
// the results actually contain), and explains how picks #2 and #3 differ.

import { MIN_MENTIONS } from './heuristics';
import type { Candidate, Prefs, Question, QuestionOption, Scored, Signal } from './types';

const known = (s: Signal) => s.level !== null && s.mentions >= MIN_MENTIONS;

/** Bayesian-smoothed rating so 4.9 from 8 reviews doesn't beat 4.6 from 900. */
function quality(c: Candidate): number {
  const r = c.rating ?? 4.0;
  const n = c.ratingCount ?? 0;
  const prior = 4.2;
  const k = 40;
  const smoothed = (r * n + prior * k) / (n + k);
  return Math.min(1, Math.max(0, (smoothed - 3.5) / 1.4));
}

export function scoreCandidate(c: Candidate, p: Prefs): number {
  let s = 0;
  let w = 0;
  const add = (value: number, weight: number) => { s += value * weight; w += weight; };

  add(quality(c), 3);

  // Does it serve the dish? Unknown is mildly negative, a clear no is a big penalty.
  const dish = c.signals.matchesDish;
  add(dish === true ? 1 : dish === null ? 0.55 : 0, 3);

  if (p.heat !== undefined && known(c.signals.heat)) add(1 - Math.abs((c.signals.heat.level as number) - p.heat) / 4, 2);
  if (p.oil === 'light' && known(c.signals.oil)) add((5 - (c.signals.oil.level as number)) / 4, 1.5);
  if (known(c.signals.tenderness) && /goat|mutton|lamb|chicken|beef/.test(p.protein ?? 'meat')) add(((c.signals.tenderness.level as number) - 1) / 4, 1);
  if (known(c.signals.rice)) add(((c.signals.rice.level as number) - 1) / 4, 0.7);
  if ((p.partySize ?? 0) >= 3 || p.extras?.includes('big portions')) {
    if (known(c.signals.portion)) add(((c.signals.portion.level as number) - 1) / 4, 1.5);
  }
  if (p.boneIn === true) add(c.signals.boneIn === true ? 1 : c.signals.boneIn === null ? 0.5 : 0, 2);
  if (p.boneIn === false) add(c.signals.boneIn === false ? 1 : c.signals.boneIn === null ? 0.6 : 0.2, 1.5);

  // Distance: gentle decay, hard-ish penalty past what they accept.
  const limit = p.maxMinutes ?? 30;
  const dist = c.minutes <= 10 ? 1 : c.minutes <= limit ? 1 - ((c.minutes - 10) / Math.max(1, limit - 10)) * 0.5 : 0.15;
  add(dist, p.maxMinutes ? 2.5 : 1.5);

  // Open now matters for "tonight" searches; unknown hours are neutral-ish.
  add(c.openNow === true ? 1 : c.openNow === false ? 0 : 0.6, 2);

  if (p.mode === 'delivery') add(c.delivery === true ? 1 : c.delivery === false ? 0 : 0.5, 2);
  if (p.mode === 'pickup') add(c.takeout === false ? 0 : 1, 1);
  if (p.mode === 'dinein') add(c.dineIn === false ? 0 : 1, 1);

  return Math.round((s / w) * 100);
}

export function rank(cands: Candidate[], p: Prefs): Scored[] {
  return cands
    .map((c) => ({ ...c, match: scoreCandidate(c, p) }))
    .sort((a, b) => b.match - a.match || a.minutes - b.minutes);
}

const top3Ids = (cands: Candidate[], p: Prefs) => rank(cands, p).slice(0, 3).map((c) => c.id).join(',');

/** How much would answering this change the top 3? 0 = not at all. */
function impact(cands: Candidate[], p: Prefs, options: QuestionOption[]): number {
  const base = top3Ids(cands, p);
  const changed = options.filter((o) => top3Ids(cands, { ...p, ...o.patch }) !== base).length;
  return changed / options.length;
}

const plural = (n: number, word = 'place') => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * Pick the single most useful question, or null when the results already make
 * the top 3 clear. Only considers things the person hasn't said, and only
 * offers options that match at least one place.
 */
export function nextQuestion(cands: Candidate[], p: Prefs, askedIds: string[]): Question | null {
  if (askedIds.length >= 2 || cands.length < 4) return null;
  const pool = rank(cands, p).filter((c) => c.signals.matchesDish !== false).slice(0, 12);
  if (pool.length < 4) return null;
  const qs: Question[] = [];

  // Bone-in vs boneless, when the meat allows it and the places split.
  if (p.boneIn === undefined && /goat|mutton|lamb|chicken/.test(p.protein ?? '') && !askedIds.includes('bone')) {
    const bone = pool.filter((c) => c.signals.boneIn === true).length;
    const boneless = pool.filter((c) => c.signals.boneIn === false).length;
    if (bone >= 1 && bone < pool.length) {
      qs.push({
        id: 'bone',
        prompt: `Only ${plural(bone)} here clearly do bone-in. Does that matter?`,
        options: [
          { id: 'bone-in', label: 'Bone-in only', count: bone, patch: { boneIn: true } },
          ...(boneless > 0 ? [{ id: 'boneless', label: 'Boneless is fine', count: boneless, patch: { boneIn: false } as Partial<Prefs> }] : []),
          { id: 'either', label: 'Either', count: pool.length, patch: { boneIn: 'either' } },
        ],
      });
    }
  }

  // Heat, when they didn't say and the places genuinely differ.
  if (p.heat === undefined && !askedIds.includes('heat')) {
    const withHeat = pool.filter((c) => known(c.signals.heat));
    const hot = withHeat.filter((c) => (c.signals.heat.level as number) >= 3.8).length;
    const mild = withHeat.filter((c) => (c.signals.heat.level as number) <= 3.2).length;
    if (hot >= 1 && mild >= 1) {
      qs.push({
        id: 'heat',
        prompt: 'Reviews split on heat here. How spicy do you want it?',
        options: [
          { id: 'mild', label: 'Mild to medium', count: mild, patch: { heat: 2.5 } },
          { id: 'hot', label: 'Proper hot', count: hot, patch: { heat: 4.5 } },
          { id: 'any-heat', label: "Doesn't matter", count: pool.length, patch: {} },
        ],
      });
    }
  }

  // Drive time, when the strongest places are far but decent ones are close.
  if (p.maxMinutes === undefined && !askedIds.includes('drive')) {
    const best = pool.slice(0, 3);
    const far = best.filter((c) => c.minutes > 18);
    const near = pool.filter((c) => c.minutes <= 15);
    if (far.length >= 1 && near.length >= 2) {
      const lo = Math.min(...far.map((c) => c.minutes));
      const hi = Math.max(...far.map((c) => c.minutes));
      qs.push({
        id: 'drive',
        prompt: `${far.length === 1 ? 'One of the strongest options is' : 'Some of the strongest options are'} ${lo === hi ? lo : `${lo}–${hi}`} min away. Worth the drive?`,
        options: [
          { id: 'go-far', label: 'Yes, worth it', count: far.length, patch: { maxMinutes: Math.max(30, hi + 2) } },
          { id: 'stay-near', label: 'Stay within 15 min', count: near.length, patch: { maxMinutes: 15 } },
        ],
      });
    }
  }

  // Pickup vs delivery, when they didn't say and delivery availability splits.
  if (p.mode === 'any' && !askedIds.includes('mode')) {
    const deliv = pool.filter((c) => c.delivery === true).length;
    if (deliv >= 1 && deliv < pool.length) {
      qs.push({
        id: 'mode',
        prompt: 'Picking it up, or want it delivered?',
        options: [
          { id: 'pickup', label: 'Pickup', count: pool.filter((c) => c.takeout !== false).length, patch: { mode: 'pickup' } },
          { id: 'delivery', label: 'Delivery', count: deliv, patch: { mode: 'delivery' } },
        ],
      });
    }
  }

  // Keep only options with matches, drop questions left with one option,
  // then ask the one that would change the top 3 the most.
  const useful = qs
    .map((q) => ({ ...q, options: q.options.filter((o) => o.count > 0) }))
    .filter((q) => q.options.length >= 2)
    .map((q) => ({ q, impact: impact(pool, p, q.options) }))
    .filter((x) => x.impact > 0)
    .sort((a, b) => b.impact - a.impact);
  return useful[0]?.q ?? null;
}

/** "Pick this if…" line for #2 and #3, compared against #1. */
export function differentiator(c: Scored, top: Scored): string {
  const reasons: string[] = [];
  if (c.minutes + 4 <= top.minutes) reasons.push(`it's closer (about ${c.minutes} min)`);
  const lvl = (s: Signal) => (known(s) ? (s.level as number) : null);
  const [cp, tp] = [lvl(c.signals.portion), lvl(top.signals.portion)];
  if (cp !== null && (tp === null || cp - tp >= 1)) reasons.push('you want bigger portions');
  const [ch, th] = [lvl(c.signals.heat), lvl(top.signals.heat)];
  if (ch !== null && th !== null && ch - th >= 0.8) reasons.push('you want more heat');
  if (ch !== null && th !== null && th - ch >= 0.8) reasons.push('you prefer it milder');
  const [cr, tr] = [lvl(c.signals.rice), lvl(top.signals.rice)];
  if (cr !== null && (tr === null || cr - tr >= 1)) reasons.push('rice matters most to you');
  if (c.delivery && !top.delivery) reasons.push('you want it delivered');
  if ((c.priceLevel ?? 9) < (top.priceLevel ?? 9)) reasons.push("you'd like it cheaper");
  if ((c.rating ?? 0) - (top.rating ?? 0) >= 0.2 && (c.ratingCount ?? 0) > 50) reasons.push('you go by overall ratings');
  if (!reasons.length) return 'Pick this if #1 is busy. A close second on most things.';
  return `Pick this if ${reasons.slice(0, 2).join(' and ')}.`;
}

/** A one-line description of what the person asked for, for the side panel. */
export function prefsSummary(p: Prefs): [string, string][] {
  const rows: [string, string][] = [];
  if (p.locationText) rows.push(['Location', p.locationText]);
  rows.push(['Dish', p.dish]);
  if (p.heat !== undefined) rows.push(['Heat', p.heat >= 4.5 ? 'Very hot' : p.heat >= 3.8 ? 'Spicy' : p.heat <= 2.5 ? 'Mild' : 'Medium']);
  if (p.oil === 'light') rows.push(['Oil', 'Not oily']);
  if (p.boneIn === true) rows.push(['Meat', 'Bone-in']);
  if (p.boneIn === false) rows.push(['Meat', 'Boneless']);
  if (p.mode !== 'any') rows.push(['How', p.mode === 'pickup' ? 'Pickup' : p.mode === 'delivery' ? 'Delivery' : 'Dine in']);
  if (p.maxMinutes) rows.push(['Drive', `≤ ${p.maxMinutes} min`]);
  if (p.partySize) rows.push(['People', String(p.partySize)]);
  if (p.extras?.length) rows.push(['Also', p.extras.join(', ')]);
  return rows;
}
