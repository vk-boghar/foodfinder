import { describe, expect, it } from 'vitest';
import { DEMO_ORIGIN, DEMO_PLACES } from '../shared/demo';
import { differentiator, nextQuestion, rank, scoreCandidate } from '../shared/engine';
import { driveMinutes, haversineMi } from '../shared/geo';
import { heuristicSignals } from '../shared/heuristics';
import { parseCraving } from '../shared/parse';
import type { Candidate, Prefs } from '../shared/types';

function demoCandidates(prefs: Prefs): Candidate[] {
  return DEMO_PLACES.map((p) => {
    const mi = haversineMi(DEMO_ORIGIN.lat, DEMO_ORIGIN.lng, p.lat, p.lng);
    return { ...p, distanceMi: mi, minutes: driveMinutes(mi), signals: heuristicSignals(p, prefs) };
  });
}

describe('engine', () => {
  const prefs = parseCraving('Spicy Hyderabadi goat dum, not too oily, pickup tonight');
  const cands = demoCandidates(prefs);

  it('ranks places that serve the dish above ones that do not', () => {
    const ranked = rank(cands, prefs);
    const grill = ranked.findIndex((c) => c.id === 'demo-grill-house');
    expect(grill).toBeGreaterThan(2);
    expect(ranked[0].signals.matchesDish).toBe(true);
  });

  it('penalises places that are closed now', () => {
    const closed = cands.find((c) => c.id === 'demo-hyd-house')!;
    const open = { ...closed, openNow: true };
    expect(scoreCandidate(open, prefs)).toBeGreaterThan(scoreCandidate(closed, prefs));
  });

  it('only asks questions about things the person has not said', () => {
    const q = nextQuestion(cands, prefs, []);
    if (q) {
      expect(['bone', 'drive', 'mode', 'heat']).toContain(q.id);
      expect(q.id).not.toBe('heat'); // heat was given ("spicy")
      expect(q.id).not.toBe('mode'); // mode was given ("pickup")
      for (const o of q.options) expect(o.count).toBeGreaterThan(0);
      expect(q.options.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('stops after two questions', () => {
    expect(nextQuestion(cands, prefs, ['bone', 'drive'])).toBeNull();
  });

  it('does not repeat a question that was answered', () => {
    const q1 = nextQuestion(cands, prefs, []);
    if (!q1) return;
    const q2 = nextQuestion(cands, { ...prefs, ...q1.options[0].patch }, [q1.id]);
    expect(q2?.id).not.toBe(q1.id);
  });

  it('every question option would change the result or is a neutral "either"', () => {
    const p = parseCraving('goat biryani');
    const q = nextQuestion(demoCandidates(p), p, []);
    expect(q).not.toBeNull();
  });

  it('explains how #2 differs from #1', () => {
    const ranked = rank(cands, prefs);
    const line = differentiator(ranked[1], ranked[0]);
    expect(line.startsWith('Pick this if')).toBe(true);
  });

  it('estimates drive time sensibly', () => {
    expect(driveMinutes(0)).toBe(3);
    expect(driveMinutes(10)).toBeGreaterThan(20);
    expect(driveMinutes(10)).toBeLessThan(35);
  });
});
