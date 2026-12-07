// Ways to get the food. No ordering APIs: we hand off to the phone, the
// restaurant's own site, maps, or a search inside DoorDash / Uber Eats.

import type { Candidate, Prefs } from './types';

export type WayKind = 'call' | 'website' | 'directions' | 'doordash' | 'ubereats';

export interface Way {
  kind: WayKind;
  label: string;
  detail: string;
  cta: string;
  href: string;
  best?: boolean;
  external: boolean;
}

const q = (s: string) => encodeURIComponent(s);

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export function waysToOrder(c: Candidate, p: Prefs): Way[] {
  const ways: Way[] = [];
  const city = (c.address ?? '').split(',').slice(-3, -2)[0]?.trim() ?? '';
  const searchName = city ? `${c.name} ${city}` : c.name;

  if (c.phone) {
    ways.push({ kind: 'call', label: 'Order by phone', detail: `${c.phone} · no fees`, cta: 'Call', href: telHref(c.phone), external: false });
  }
  if (c.website) {
    ways.push({ kind: 'website', label: "Restaurant's website", detail: 'May offer online pickup · no app fees', cta: 'Open', href: c.website, external: true });
  }
  const mapsHref = c.mapsUrl ?? `https://www.google.com/maps/search/?api=1&query=${q(`${c.name} ${c.address ?? ''}`)}`;
  ways.push({ kind: 'directions', label: 'Directions', detail: `About ${c.minutes} min drive`, cta: 'Maps', href: mapsHref, external: true });

  if (c.delivery !== false) {
    ways.push({ kind: 'doordash', label: 'DoorDash', detail: 'Search in the app · fees apply', cta: 'Search', href: `https://www.doordash.com/search/store/${q(searchName)}/`, external: true });
    ways.push({ kind: 'ubereats', label: 'Uber Eats', detail: 'Search in the app · fees apply', cta: 'Search', href: `https://www.ubereats.com/search?q=${q(searchName)}`, external: true });
  }

  // Mark the best way for this person tonight.
  const pick = (kind: WayKind) => ways.find((w) => w.kind === kind);
  const best = p.mode === 'delivery'
    ? pick('doordash') ?? pick('ubereats') ?? pick('call')
    : p.mode === 'dinein'
      ? pick('directions')
      : pick('call') ?? pick('website') ?? pick('directions');
  if (best) best.best = true;
  return ways;
}

export function bestWayReason(ways: Way[], p: Prefs): string {
  const best = ways.find((w) => w.best);
  if (!best) return '';
  switch (best.kind) {
    case 'call': return 'Calling is usually fastest for pickup and skips app fees.';
    case 'website': return "Ordering on their own site skips delivery-app fees.";
    case 'directions': return 'Best enjoyed fresh at the restaurant.';
    case 'doordash':
    case 'ubereats': return p.mode === 'delivery' ? 'You asked for delivery. Check both apps; fees and times differ.' : '';
  }
}
