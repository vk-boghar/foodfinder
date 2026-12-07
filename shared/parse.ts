// Rule-based craving parser. Used when no AI key is set (demo mode), and to fill
// gaps or sanity-check what the AI returns. Deliberately simple and predictable.

import type { Mode, Prefs } from './types';

const STYLES: [RegExp, string][] = [
  [/hyderabad/i, 'Hyderabadi'],
  [/\bambur\b/i, 'Ambur'],
  [/\barcot\b/i, 'Arcot'],
  [/dindigul|seeraga/i, 'Dindigul'],
  [/lucknow|awadhi/i, 'Lucknowi'],
  [/kolkata|calcutta/i, 'Kolkata'],
  [/malabar|thalassery|kerala/i, 'Malabar'],
  [/\bsindhi\b/i, 'Sindhi'],
  [/donne|bangalore|bengaluru/i, 'Donne'],
  [/\bchettinad\b/i, 'Chettinad'],
];

const PROTEINS: [RegExp, NonNullable<Prefs['protein']>][] = [
  [/\bgoat\b/i, 'goat'],
  [/\bmutton\b/i, 'mutton'],
  [/\blamb\b/i, 'lamb'],
  [/\bchicken\b/i, 'chicken'],
  [/\b(veg|vegetable|vegetarian)\b/i, 'veg'],
  [/\bpaneer\b/i, 'paneer'],
  [/\begg\b/i, 'egg'],
  [/\b(shrimp|prawn)s?\b/i, 'shrimp'],
  [/\bfish\b/i, 'fish'],
  [/\bbeef\b/i, 'beef'],
];

// Bay Area places people are likely to name. Matched as whole words.
const PLACES = [
  'San Francisco', 'SF', 'Oakland', 'Berkeley', 'San Jose', 'Fremont', 'Newark', 'Union City', 'Hayward',
  'Livermore', 'Pleasanton', 'Dublin', 'San Ramon', 'Danville', 'Walnut Creek', 'Concord', 'Milpitas',
  'Santa Clara', 'Sunnyvale', 'Mountain View', 'Palo Alto', 'Cupertino', 'Campbell', 'Redwood City',
  'San Mateo', 'Foster City', 'Daly City', 'South San Francisco', 'Menlo Park', 'Emeryville', 'Alameda',
  'San Leandro', 'Castro Valley', 'Tracy', 'Mission District', 'Saratoga', 'Los Gatos',
];

export function parseCraving(text: string, base?: Partial<Prefs>): Prefs {
  const t = ` ${text.trim()} `;
  const prefs: Prefs = { dish: 'biryani', mode: 'any', ...base } as Prefs;

  for (const [re, style] of STYLES) if (re.test(t)) { prefs.style = style; break; }
  for (const [re, p] of PROTEINS) if (re.test(t)) { prefs.protein = p; break; }

  if (/\b(not|no|less|without)\s+(too\s+)?(oily|greasy|oil)\b|\blight\b|\bnot heavy\b/i.test(t)) prefs.oil = 'light';

  if (/\b(very|extra|super|andhra|fiery|really)\s+(spicy|hot)\b|\bfiery\b/i.test(t)) prefs.heat = 5;
  else if (/\b(spicy|hot)\b/i.test(t)) prefs.heat = 4;
  else if (/\bmedium\b/i.test(t)) prefs.heat = 3;
  else if (/\b(mild|not spicy|less spicy|kid)/i.test(t)) prefs.heat = 2;

  const mode = detectMode(t);
  if (mode) prefs.mode = mode;

  if (/\bbone[- ]?in\b|\bwith bone/i.test(t)) prefs.boneIn = true;
  else if (/\bboneless\b/i.test(t)) prefs.boneIn = false;

  const party = t.match(/\bfor\s+(\d{1,2})\b|\b(\d{1,2})\s+(people|of us|persons)\b/i);
  if (party) prefs.partySize = Number(party[1] ?? party[2]);
  else if (/\bfamily\b/i.test(t)) prefs.partySize = 4;

  const mins = t.match(/\b(?:within|under|less than)\s+(\d{1,2})\s*(?:min|minutes)\b/i);
  if (mins) prefs.maxMinutes = Number(mins[1]);

  const loc = t.match(/\b(?:in|near|around|at)\s+([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,2})/);
  const known = PLACES.find((p) => new RegExp(`\\b${p}\\b`, 'i').test(t));
  if (known) prefs.locationText = known === 'SF' ? 'San Francisco' : known;
  else if (loc && !/^(the|a|my)$/i.test(loc[1])) prefs.locationText = loc[1];

  const extras: string[] = [];
  if (/big portion|large portion|huge portion|generous/i.test(t)) extras.push('big portions');
  if (/salan|raita/i.test(t)) extras.push('salan & raita');
  if (/parking/i.test(t)) extras.push('easy parking');
  if (/late|after 10|midnight/i.test(t)) extras.push('open late');
  if (extras.length) prefs.extras = Array.from(new Set([...(prefs.extras ?? []), ...extras]));

  prefs.dish = dishQuery(prefs);
  return prefs;
}

function detectMode(t: string): Mode | undefined {
  if (/\b(deliver|delivery|delivered|doordash|uber ?eats)\b/i.test(t)) return 'delivery';
  if (/\b(pick ?up|pickup|takeout|take out|to go|collect)\b/i.test(t)) return 'pickup';
  if (/\b(dine ?in|sit down|eat there|restaurant to sit)\b/i.test(t)) return 'dinein';
  return undefined;
}

/** Build the phrase we send to Places from the structured prefs. */
export function dishQuery(p: Partial<Prefs>): string {
  const parts = [p.style, p.protein === 'mutton' ? 'goat' : p.protein, 'biryani'].filter(Boolean);
  return parts.join(' ');
}
