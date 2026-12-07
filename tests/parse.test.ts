import { describe, expect, it } from 'vitest';
import { heuristicSignals, verifiedQuotes } from '../shared/heuristics';
import { DEMO_PLACES } from '../shared/demo';
import { parseCraving } from '../shared/parse';

describe('parseCraving', () => {
  it('reads style, meat, heat, oil and mode', () => {
    const p = parseCraving('Spicy Hyderabadi goat dum, not too oily, pickup tonight');
    expect(p).toMatchObject({ style: 'Hyderabadi', protein: 'goat', heat: 4, oil: 'light', mode: 'pickup' });
    expect(p.dish).toBe('Hyderabadi goat biryani');
  });

  it('reads party size, delivery and a named city', () => {
    const p = parseCraving('Ambur chicken biryani for 4, delivered by 8 in Fremont');
    expect(p).toMatchObject({ style: 'Ambur', protein: 'chicken', partySize: 4, mode: 'delivery', locationText: 'Fremont' });
  });

  it('treats mutton as goat for the search phrase', () => {
    expect(parseCraving('mutton biryani').dish).toBe('goat biryani');
  });

  it('defaults to plain biryani', () => {
    const p = parseCraving('something good');
    expect(p.dish).toBe('biryani');
    expect(p.mode).toBe('any');
  });
});

describe('heuristic review reading', () => {
  const ember = DEMO_PLACES.find((p) => p.id === 'demo-deccan-ember')!;
  const prefs = parseCraving('spicy goat biryani');

  it('finds heat, oil and tenderness with mention counts', () => {
    const s = heuristicSignals(ember, prefs);
    expect(s.matchesDish).toBe(true);
    expect(s.heat.level).toBeGreaterThanOrEqual(4);
    expect(s.heat.mentions).toBeGreaterThanOrEqual(2);
    expect(s.oil.level).toBeLessThanOrEqual(2);
    expect(s.boneIn).toBe(true);
    expect(s.waitMentions).toBeGreaterThanOrEqual(1);
  });

  it('marks a place with no biryani evidence as not matching', () => {
    const grill = DEMO_PLACES.find((p) => p.id === 'demo-grill-house')!;
    expect(heuristicSignals(grill, prefs).matchesDish).toBe(false);
  });

  it('keeps only quotes that really appear in the reviews', () => {
    const q = verifiedQuotes(['Not oily at all.', 'This was the best biryani in the universe'], ember);
    expect(q.map((x) => x.text)).toEqual(['Not oily at all.']);
    expect(verifiedQuotes(['The goat dum biryani is the real deal. B'], ember)).toEqual([]);
  });
});
