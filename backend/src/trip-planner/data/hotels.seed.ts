import { TOWNS } from './towns';

// Seed stays the trip planner suggests for overnight clusters.
// These are sample listings, not real businesses: when the Hotel table exists,
// replace HOTEL_SEED with a query that returns the same PlannerHotel shape.

export type HotelStyle = 'beach' | 'hill' | 'heritage' | 'wild' | 'city';

export type PlannerHotel = {
  id: string;
  name: string;
  town: string;
  district: string;
  lat: number;
  lng: number;
  stars: number;
  rating: number;
  pricePerNight: number; // USD, lowest room
  style: HotelStyle;
  image: string;
  amenities: string[];
};

const IMAGES: Record<HotelStyle, string[]> = {
  beach: [
    '/images/landing-page/mirissabeach.png',
    '/images/Location/Main-Location/category/beach.png',
  ],
  hill: [
    '/images/Location/Main-Location/category/hill.png',
    '/images/provider/Main/provider-home.png',
  ],
  heritage: [
    '/images/Location/Main-Location/category/heritage.png',
    '/images/landing-page/sigiriya.png',
  ],
  wild: [
    '/images/Location/Main-Location/category/wild.png',
    '/images/Location/Main-Location/category/adventure.png',
  ],
  city: [
    '/images/provider/Main/hotel.png',
    '/images/landing-page/gallefort.png',
  ],
};

const AMENITIES: Record<HotelStyle, string[]> = {
  beach: ['Beach access', 'Pool', 'Free Wi-Fi', 'Breakfast'],
  hill: ['Mountain view', 'Fireplace', 'Free Wi-Fi', 'Breakfast'],
  heritage: ['Pool', 'Bicycle hire', 'Free Wi-Fi', 'Breakfast'],
  wild: ['Safari desk', 'Pool', 'Free Wi-Fi', 'All meals'],
  city: ['Restaurant', 'Airport transfer', 'Free Wi-Fi', 'Breakfast'],
};

let counter = 0;

// A stay a short way from a town centre; dLat/dLng are offsets in degrees.
const stay = (
  townId: string,
  name: string,
  style: HotelStyle,
  stars: number,
  pricePerNight: number,
  rating: number,
  dLat = 0,
  dLng = 0,
): PlannerHotel => {
  const town = TOWNS.find((entry) => entry.id === townId);
  if (!town) throw new Error(`Unknown town ${townId}`);
  const images = IMAGES[style];
  counter += 1;
  return {
    // Stable across edits to this list, because saved itineraries keep it.
    id: `seed-${name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}`,
    name,
    town: town.name,
    district: town.district,
    lat: Number((town.lat + dLat).toFixed(4)),
    lng: Number((town.lng + dLng).toFixed(4)),
    stars,
    rating,
    pricePerNight,
    style,
    image: images[counter % images.length],
    amenities: AMENITIES[style],
  };
};

export const HOTEL_SEED: PlannerHotel[] = [
  // Colombo and the west coast
  stay('colombo', 'Lotus Harbour Hotel', 'city', 5, 165, 4.6, 0.004, -0.006),
  stay('colombo', 'Galle Face Garden Inn', 'city', 3, 58, 4.2, -0.012, -0.004),
  stay('negombo', 'Lagoon Breeze Resort', 'beach', 4, 92, 4.4, 0.01, -0.004),
  stay(
    'negombo',
    'Fishermen’s Bay Guesthouse',
    'beach',
    2,
    32,
    4.1,
    -0.006,
    -0.003,
  ),
  stay('kalutara', 'River Mouth Retreat', 'beach', 4, 110, 4.3, 0.006, -0.004),
  stay('bentota', 'Bentota Sands Villa', 'beach', 4, 125, 4.5, 0.003, -0.003),

  // South coast
  stay('hikkaduwa', 'Coral Reef Cabanas', 'beach', 3, 55, 4.2, 0.004, -0.003),
  stay(
    'galle',
    'Fort Ramparts Boutique',
    'heritage',
    4,
    140,
    4.7,
    -0.024,
    0.003,
  ),
  stay('galle', 'Lighthouse View Homestay', 'city', 2, 35, 4.3, 0.01, 0.01),
  stay(
    'unawatuna',
    'Jungle Beach Bungalows',
    'beach',
    3,
    68,
    4.4,
    -0.004,
    0.006,
  ),
  stay('mirissa', 'Whale Watch Bay Resort', 'beach', 4, 118, 4.5, 0.002, 0.004),
  stay('weligama', 'Surf Point Lodge', 'beach', 2, 40, 4.3, 0.003, -0.004),
  stay('tangalle', 'Blue Lagoon Eco Stay', 'beach', 3, 75, 4.4, 0.004, 0.008),

  // Deep south and parks
  stay(
    'tissamaharama',
    'Yala Gate Safari Lodge',
    'wild',
    4,
    135,
    4.5,
    0.01,
    0.02,
  ),
  stay(
    'tissamaharama',
    'Tissa Lake Guesthouse',
    'wild',
    2,
    30,
    4.2,
    -0.004,
    -0.006,
  ),
  stay('udawalawe', 'Elephant Trail Camp', 'wild', 3, 85, 4.4, 0.006, 0.01),
  stay('kataragama', 'Menik River Rest', 'heritage', 2, 28, 4.0, 0.004, -0.004),
  stay('deniyaya', 'Rainforest Edge Lodge', 'wild', 3, 70, 4.5, -0.006, 0.008),

  // Hill country
  stay(
    'kandy',
    'Lakeside Temple View Hotel',
    'heritage',
    4,
    120,
    4.5,
    0.002,
    0.008,
  ),
  stay('kandy', 'Hanthana Hills Residence', 'hill', 3, 60, 4.3, -0.02, 0.006),
  stay(
    'peradeniya',
    'Botanic Garden Homestay',
    'hill',
    2,
    34,
    4.2,
    0.003,
    0.002,
  ),
  stay(
    'nuwara-eliya',
    'Gregory Lake Manor',
    'hill',
    4,
    130,
    4.6,
    -0.006,
    0.006,
  ),
  stay(
    'nuwara-eliya',
    'Tea Planter’s Cottage',
    'hill',
    3,
    65,
    4.4,
    0.01,
    -0.004,
  ),
  stay('hatton', 'Adam’s Peak Trail Inn', 'hill', 2, 38, 4.3, -0.06, -0.06),
  stay('ella', 'Nine Arches Hideaway', 'hill', 3, 72, 4.6, 0.004, 0.006),
  stay('ella', 'Little Adam’s Peak Lodge', 'hill', 4, 145, 4.7, -0.008, 0.012),
  stay('haputale', 'Lipton Ridge Bungalow', 'hill', 3, 66, 4.4, 0.006, 0.01),
  stay('badulla', 'Dunhinda Falls Inn', 'city', 2, 30, 4.0, 0.006, 0.004),

  // Cultural triangle
  stay(
    'sigiriya',
    'Lion Rock Eco Villas',
    'heritage',
    4,
    150,
    4.7,
    -0.004,
    -0.012,
  ),
  stay(
    'sigiriya',
    'Pidurangala Village Stay',
    'heritage',
    2,
    36,
    4.4,
    0.008,
    -0.002,
  ),
  stay('dambulla', 'Cave Temple Retreat', 'heritage', 3, 62, 4.3, 0.004, 0.006),
  stay(
    'habarana',
    'Minneriya Safari Resort',
    'wild',
    4,
    115,
    4.4,
    -0.004,
    0.006,
  ),
  stay(
    'polonnaruwa',
    'Parakrama Lake Hotel',
    'heritage',
    3,
    58,
    4.3,
    0.006,
    -0.008,
  ),
  stay(
    'anuradhapura',
    'Sacred City Tourist Hotel',
    'heritage',
    3,
    55,
    4.2,
    -0.006,
    0.006,
  ),
  stay(
    'anuradhapura',
    'Tissa Wewa Guesthouse',
    'heritage',
    2,
    28,
    4.1,
    0.004,
    -0.006,
  ),

  // East coast
  stay(
    'trincomalee',
    'Nilaveli Coral Beach Hotel',
    'beach',
    4,
    112,
    4.5,
    0.08,
    -0.02,
  ),
  stay('trincomalee', 'Fort Frederick Inn', 'city', 2, 36, 4.1, 0.004, 0.004),
  stay(
    'batticaloa',
    'Pasikudah Blue Water Resort',
    'beach',
    4,
    128,
    4.5,
    0.18,
    -0.1,
  ),
  stay(
    'arugam-bay',
    'Main Point Surf Cabanas',
    'beach',
    3,
    64,
    4.5,
    0.004,
    0.002,
  ),

  // North
  stay(
    'jaffna',
    'Nallur Heritage Residence',
    'heritage',
    3,
    60,
    4.3,
    0.008,
    0.004,
  ),
  stay('jaffna', 'Palmyrah Coast Hotel', 'city', 4, 95, 4.4, -0.006, -0.008),
  stay('mannar', 'Baobab Island Guesthouse', 'beach', 2, 32, 4.0, 0.004, 0.004),
  stay(
    'kalpitiya',
    'Dolphin Lagoon Kite Camp',
    'beach',
    3,
    70,
    4.4,
    0.006,
    0.004,
  ),
];
