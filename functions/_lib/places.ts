// Google Places API (New). ONE Text Search call per search returns up to 20
// restaurants with their reviews, hours, phone and delivery flags. That single
// call (Text Search Enterprise + Atmosphere SKU) is the main running cost.

import type { Place } from '../../shared/types';
import type { Env } from './env';

const FIELDS = [
  'places.id', 'places.displayName', 'places.formattedAddress', 'places.location', 'places.rating',
  'places.userRatingCount', 'places.priceLevel', 'places.currentOpeningHours', 'places.nationalPhoneNumber',
  'places.websiteUri', 'places.googleMapsUri', 'places.delivery', 'places.takeout', 'places.dineIn',
  'places.reviews', 'places.businessStatus',
].join(',');

const PRICE: Record<string, number> = {
  PRICE_LEVEL_INEXPENSIVE: 1, PRICE_LEVEL_MODERATE: 2, PRICE_LEVEL_EXPENSIVE: 3, PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

interface RawPlace {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  currentOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
  nationalPhoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
  delivery?: boolean;
  takeout?: boolean;
  dineIn?: boolean;
  businessStatus?: string;
  reviews?: { rating?: number; text?: { text?: string }; originalText?: { text?: string }; relativePublishTimeDescription?: string; authorAttribution?: { displayName?: string } }[];
}

/** Today's hours line from Places' Monday-first weekday list, in Bay Area time. */
export function hoursToday(descriptions: string[] | undefined, now = new Date()): string | undefined {
  if (!descriptions?.length) return undefined;
  const day = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'America/Los_Angeles' }).format(now);
  const line = descriptions.find((d) => d.startsWith(day));
  return line?.replace(/^[A-Za-z]+:\s*/, '').replace(/ | /g, ' ');
}

export function mapPlace(r: RawPlace): Place | null {
  if (!r.id || !r.location || !r.displayName?.text) return null;
  if (r.businessStatus && r.businessStatus !== 'OPERATIONAL') return null;
  return {
    id: r.id,
    name: r.displayName.text,
    address: r.formattedAddress,
    lat: r.location.latitude,
    lng: r.location.longitude,
    rating: r.rating,
    ratingCount: r.userRatingCount,
    priceLevel: r.priceLevel ? PRICE[r.priceLevel] : undefined,
    openNow: r.currentOpeningHours?.openNow,
    hoursToday: hoursToday(r.currentOpeningHours?.weekdayDescriptions),
    phone: r.nationalPhoneNumber,
    website: r.websiteUri,
    mapsUrl: r.googleMapsUri,
    delivery: r.delivery,
    takeout: r.takeout,
    dineIn: r.dineIn,
    reviews: (r.reviews ?? [])
      .map((v) => ({
        text: (v.text?.text ?? v.originalText?.text ?? '').slice(0, 700),
        rating: v.rating,
        when: v.relativePublishTimeDescription,
        author: v.authorAttribution?.displayName,
      }))
      .filter((v) => v.text.length > 0),
  };
}

export async function textSearch(
  env: Env,
  query: string,
  origin: { lat: number; lng: number },
  fetcher: typeof fetch = fetch,
): Promise<Place[]> {
  const res = await fetcher('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'X-Goog-Api-Key': env.GOOGLE_MAPS_KEY ?? '',
      'X-Goog-FieldMask': FIELDS,
    },
    body: JSON.stringify({
      textQuery: query,
      pageSize: 20,
      languageCode: 'en',
      regionCode: 'US',
      locationBias: { circle: { center: { latitude: origin.lat, longitude: origin.lng }, radius: 30000 } },
    }),
  });
  if (!res.ok) throw new Error(`places ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = (await res.json()) as { places?: RawPlace[] };
  return (data.places ?? []).map(mapPlace).filter((p): p is Place => p !== null);
}

/** Turn "Fremont" into coordinates (Geocoding API, Essentials SKU). */
export async function geocode(
  env: Env,
  text: string,
  fetcher: typeof fetch = fetch,
): Promise<{ lat: number; lng: number; label: string } | null> {
  const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
  url.searchParams.set('address', text);
  url.searchParams.set('components', 'country:US');
  // Prefer Bay Area matches for ambiguous names.
  url.searchParams.set('bounds', '36.9,-122.7|38.4,-121.4');
  url.searchParams.set('key', env.GOOGLE_MAPS_KEY ?? '');
  const res = await fetcher(url.toString());
  if (!res.ok) return null;
  const data = (await res.json()) as { results?: { formatted_address: string; geometry: { location: { lat: number; lng: number } } }[] };
  const hit = data.results?.[0];
  if (!hit) return null;
  return { lat: hit.geometry.location.lat, lng: hit.geometry.location.lng, label: hit.formatted_address.replace(/, USA$/, '') };
}
