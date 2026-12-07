// Demo data so the site works end to end without any API keys.
// Every restaurant and review here is FICTIONAL. The UI labels demo results.

import type { Place } from './types';

export const DEMO_PLACES: Place[] = [
  {
    id: 'demo-deccan-ember', name: 'Deccan Ember Kitchen (demo)', address: '100 Sample Ave, Pleasanton, CA 94566, USA',
    lat: 37.6624, lng: -121.8747, rating: 4.6, ratingCount: 812, priceLevel: 2, openNow: true, hoursToday: '11:00 AM – 11:00 PM',
    phone: '(555) 010-0101', website: 'https://example.com/deccan-ember', delivery: true, takeout: true, dineIn: true,
    reviews: [
      { rating: 5, text: 'The goat dum biryani is the real deal. Bone-in pieces that fall off the bone and a real green chili heat. Not oily at all.' },
      { rating: 5, text: 'Spicy, fragrant rice with separate grains. Ask for extra mirchi ka salan. Weekend dinner had a long wait though.' },
      { rating: 4, text: 'Goat biryani was very spicy and tender. Chicken biryani was just okay.' },
      { rating: 5, text: 'Light, not greasy, and the meat was so tender. Good portion for one hungry person.' },
      { rating: 4, text: 'Great goat dum biryani but we waited 30 minutes for pickup on a Saturday.' },
    ],
  },
  {
    id: 'demo-saffron-lane', name: 'Saffron Lane (demo)', address: '22 Example St, Dublin, CA 94568, USA',
    lat: 37.7022, lng: -121.9358, rating: 4.4, ratingCount: 1240, priceLevel: 2, openNow: true, hoursToday: '11:30 AM – 10:30 PM',
    phone: '(555) 010-0202', website: 'https://example.com/saffron-lane', delivery: true, takeout: true, dineIn: true,
    reviews: [
      { rating: 5, text: 'Huge portion of goat biryani, easily feeds two. Mild to medium spice, kids loved it.' },
      { rating: 4, text: 'Generous portions and fluffy basmati. The goat biryani was mild for my taste.' },
      { rating: 4, text: 'Bone-in goat, tender meat, a bit oily at the bottom of the box.' },
      { rating: 5, text: 'Family pack is a great deal. Big portion, nicely spiced, comes with raita and salan.' },
      { rating: 4, text: 'Solid goat biryani. Not too spicy. Quick pickup.' },
    ],
  },
  {
    id: 'demo-dum-room', name: 'The Dum Room (demo)', address: '9 Placeholder Blvd, Fremont, CA 94538, USA',
    lat: 37.5485, lng: -121.9886, rating: 4.7, ratingCount: 530, priceLevel: 2, openNow: true, hoursToday: '5:00 PM – 10:00 PM',
    phone: '(555) 010-0303', website: 'https://example.com/dum-room', delivery: false, takeout: true, dineIn: true,
    reviews: [
      { rating: 5, text: 'Best rice of any biryani in the Bay. Long grain, fragrant, perfectly separate. Fiery goat dum biryani.' },
      { rating: 5, text: 'Extremely spicy goat biryani, sealed with dough, tender meat. Worth the drive.' },
      { rating: 4, text: 'Goat biryani only on weekends. Small portion for the price.' },
      { rating: 5, text: 'Very spicy and not greasy. The rice is the star.' },
    ],
  },
  {
    id: 'demo-charcoal-handi', name: 'Charcoal Handi (demo)', address: '4 Mock Rd, Livermore, CA 94550, USA',
    lat: 37.6819, lng: -121.7680, rating: 4.2, ratingCount: 310, priceLevel: 1, openNow: true, hoursToday: '11:00 AM – 10:00 PM',
    phone: '(555) 010-0404', delivery: true, takeout: true, dineIn: true,
    reviews: [
      { rating: 4, text: 'Close by and quick. Goat biryani was boneless, decent spice, a bit oily.' },
      { rating: 3, text: 'Oily biryani, too much ghee for me. Chicken 65 was good.' },
      { rating: 4, text: 'Good portion, spicy goat biryani, reasonable price.' },
      { rating: 5, text: 'Our go-to for quick biryani pickup. Boneless goat, fragrant rice.' },
    ],
  },
  {
    id: 'demo-ambur-star', name: 'Ambur Star Biryani (demo)', address: '77 Sample Way, San Ramon, CA 94583, USA',
    lat: 37.7799, lng: -121.9780, rating: 4.5, ratingCount: 420, priceLevel: 2, openNow: true, hoursToday: '11:00 AM – 9:30 PM',
    phone: '(555) 010-0505', website: 'https://example.com/ambur-star', delivery: true, takeout: true, dineIn: false,
    reviews: [
      { rating: 5, text: 'Ambur style with seeraga samba rice, mutton biryani is tender and not oily. Medium spice.' },
      { rating: 4, text: 'Light and flavorful mutton biryani, bone-in pieces. Comes with brinjal curry and raita.' },
      { rating: 5, text: 'Tastes like home. Balanced spice, not heavy, tender meat.' },
      { rating: 4, text: 'Takeout only. Good portion.' },
    ],
  },
  {
    id: 'demo-nawab-nights', name: 'Nawab Nights (demo)', address: '15 Test Ct, Pleasanton, CA 94588, USA',
    lat: 37.6930, lng: -121.9020, rating: 4.1, ratingCount: 205, priceLevel: 3, openNow: true, hoursToday: '5:00 PM – 11:30 PM',
    phone: '(555) 010-0606', website: 'https://example.com/nawab-nights', delivery: true, takeout: true, dineIn: true,
    reviews: [
      { rating: 4, text: 'Lucknowi style, very mild and fragrant. Goat was tender. Pricey.' },
      { rating: 4, text: 'Elegant mild biryani, not spicy at all, beautiful rice.' },
      { rating: 3, text: 'Too mild for me and small portion.' },
    ],
  },
  {
    id: 'demo-grill-house', name: 'Tri-Valley Grill House (demo)', address: '3 Example Pl, Livermore, CA 94551, USA',
    lat: 37.6990, lng: -121.7420, rating: 4.3, ratingCount: 980, priceLevel: 2, openNow: true, hoursToday: '11:00 AM – 10:00 PM',
    phone: '(555) 010-0707', delivery: true, takeout: true, dineIn: true,
    reviews: [
      { rating: 5, text: 'Great kebabs and burgers. Friendly staff.' },
      { rating: 4, text: 'Love the lamb chops. Parking is easy.' },
      { rating: 4, text: 'Good naan and butter chicken.' },
    ],
  },
  {
    id: 'demo-hyd-house', name: 'Hyderabad House Express (demo)', address: '61 Mock Ave, Fremont, CA 94536, USA',
    lat: 37.5600, lng: -122.0120, rating: 4.0, ratingCount: 1650, priceLevel: 1, openNow: false, hoursToday: 'Closed today',
    phone: '(555) 010-0808', delivery: true, takeout: true, dineIn: true,
    reviews: [
      { rating: 4, text: 'Spicy goat biryani, bone-in, generous portion. Can be greasy.' },
      { rating: 4, text: 'Very spicy and oily but tasty.' },
      { rating: 3, text: 'Long wait and the goat was a bit tough.' },
    ],
  },
];

export const DEMO_ORIGIN = { lat: 37.6819, lng: -121.7680, label: 'Livermore, CA (demo)' };
