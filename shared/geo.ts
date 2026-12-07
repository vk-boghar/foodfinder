// Distance and a rough drive-time estimate. We deliberately avoid a paid routing
// API: Bay Area driving averages out near these numbers and the UI says "about".

export function haversineMi(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 3958.8;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Straight-line miles → estimated drive minutes (road factor 1.3, ~32 mph average, +3 min parking). */
export function driveMinutes(miles: number): number {
  return Math.max(3, Math.round((miles * 1.3 * 60) / 32 + 3));
}

export const BAY_AREA_CENTER = { lat: 37.6, lng: -122.05, label: 'Bay Area' };
