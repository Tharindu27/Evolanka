import type { Place } from '@/lib/places';
import type { Coordinates } from '@/lib/trip-planner-api';

// Builds a first list of places for a trip from the parts of the island a traveler wants to see,
// where they start and end, and how many days they have. It only estimates; the optimizer plans
// the real road route afterwards, and the traveler can add or remove places before that.

export type Region = { id: string; name: string; note: string; districts: string[] };

export const REGIONS: Region[] = [
  {
    id: 'south',
    name: 'South coast & Yala',
    note: 'Galle, Mirissa, Tangalle, Yala',
    districts: ['Galle', 'Matara', 'Hambantota', 'Monaragala'],
  },
  {
    id: 'west',
    name: 'Colombo & west coast',
    note: 'Colombo, Negombo, Kalutara, Kalpitiya',
    districts: ['Colombo', 'Gampaha', 'Kalutara', 'Puttalam'],
  },
  { id: 'kandy', name: 'Kandy & around', note: 'Temple of the Tooth, Pinnawala', districts: ['Kandy', 'Kegalle'] },
  { id: 'hill', name: 'Hill country', note: 'Nuwara Eliya, Ella, Horton Plains', districts: ['Nuwara Eliya', 'Badulla', 'Ratnapura'] },
  {
    id: 'cultural',
    name: 'Cultural triangle',
    note: 'Sigiriya, Anuradhapura, Polonnaruwa',
    districts: ['Anuradhapura', 'Polonnaruwa', 'Matale', 'Kurunegala'],
  },
  { id: 'east', name: 'East coast', note: 'Trincomalee, Pasikudah, Arugam Bay', districts: ['Trincomalee', 'Batticaloa', 'Ampara'] },
  { id: 'north', name: 'North', note: 'Jaffna, Delft, Mannar', districts: ['Jaffna', 'Kilinochchi', 'Mannar', 'Mullaitivu', 'Vavuniya'] },
];

const regionByDistrict = new Map(REGIONS.flatMap((region) => region.districts.map((district) => [district.toLowerCase(), region.id])));

export const regionOf = (place: Place) => regionByDistrict.get(place.district.trim().toLowerCase()) ?? null;

// Usable sightseeing and driving time in one day, kept a little short for meals and check-ins.
const DAY_MINUTES = 510;
const SLACK = 0.8;
// Roads wind: about 1.4 times the straight line, at about 40 km/h on average.
const ROAD_FACTOR = 1.4;
const KMH = 40;
// No more than this many places a day, even when they sit side by side.
const PER_DAY = 3.5;

const VISIT_BY_CATEGORY: Record<string, number> = { wild: 180, beach: 120, adventure: 120, heritage: 105, hill: 75, religious: 60 };

// The sights most first-time visitors come for. They win over a quieter place nearby unless they are far off the road.
const MUST_SEE = [
  /sigiriya/i,
  /dambulla/i,
  /sacred tooth/i,
  /peradeniya/i,
  /polonnaruwa ancient/i,
  /ruwanwelisaya/i,
  /sri maha bodhi/i,
  /mihintale/i,
  /minneriya/i,
  /^yala/i,
  /udawalawe national/i,
  /mirissa/i,
  /unawatuna/i,
  /bentota/i,
  /hikkaduwa/i,
  /horton plains/i,
  /nine arches/i,
  /little adam/i,
  /ella rock/i,
  /adam.s peak/i,
  /pinnawala/i,
  /sinharaja/i,
  /gregory lake/i,
  /galle face/i,
  /gangaramaya/i,
  /nallur/i,
  /jaffna fort/i,
  /nilaveli/i,
  /pigeon island/i,
  /koneswaram/i,
  /arugam/i,
  /pasikudah/i,
  /wilpattu/i,
  /kalpitiya/i,
];

export const isMustSee = (place: Place) => MUST_SEE.some((pattern) => pattern.test(place.name));

// How strongly a place pulls: well-known sights first, then places with more photos.
const appeal = (place: Place) => (1 + (isMustSee(place) ? 2.5 : 0)) * (1 + 0.08 * Math.min(place.gallery.length, 5));

export const visitEstimate = (place: Place) => Math.max(60, ...place.categoryIds.map((id) => VISIT_BY_CATEGORY[id] ?? 90));

const km = (a: Coordinates, b: Coordinates) => {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};

export const driveMinutes = (a: Coordinates, b: Coordinates) => ((km(a, b) * ROAD_FACTOR) / KMH) * 60;

type Stop = { point: Coordinates; place?: Place };

export type SuggestInput = {
  places: Place[];
  regionIds: string[];
  interestIds: string[];
  start: Coordinates | null;
  end: Coordinates | null;
  days: number;
  limit: number;
};

export type Suggestion = {
  ids: number[];
  driveMinutes: number;
  visitMinutes: number;
  // Regions there was no time to reach, with about how many days the trip would need to include them.
  dropped: { regionId: string; daysNeeded: number }[];
  // Places in the chosen regions that were not picked, cheapest to add first.
  more: number[];
};

// The cheapest place to slot a stop into the route, and the extra driving it adds.
function bestInsert(route: Stop[], point: Coordinates, openEnd: boolean) {
  if (route.length === 0) return { at: 0, extra: 0 };
  let best = { at: route.length, extra: openEnd ? driveMinutes(route[route.length - 1].point, point) : Infinity };
  for (let i = 0; i < route.length - 1; i += 1) {
    const a = route[i].point;
    const b = route[i + 1].point;
    const extra = driveMinutes(a, point) + driveMinutes(point, b) - driveMinutes(a, b);
    if (extra < best.extra) best = { at: i + 1, extra };
  }
  return best;
}

export function suggestPlaces({ places, regionIds, interestIds, start, end, days, limit }: SuggestInput): Suggestion {
  const budget = days * DAY_MINUTES * SLACK;
  const cap = Math.min(limit, Math.max(1, Math.round(days * PER_DAY)));
  const pool = places.filter(
    (place) =>
      place.coordinates &&
      regionIds.includes(regionOf(place) ?? '') &&
      (!interestIds.length || place.categoryIds.some((id) => interestIds.includes(id))),
  );

  // Start and end stay fixed; with no end the route may finish anywhere.
  const route: Stop[] = [];
  if (start) route.push({ point: start });
  if (end) route.push({ point: end });
  const openEnd = !end;
  let drive = start && end ? driveMinutes(start, end) : 0;
  let visit = 0;
  const chosen = new Set<string>();
  const perCategory = new Map<string, number>();

  const add = (place: Place) => {
    const { at, extra } = bestInsert(route, place.coordinates!, openEnd);
    route.splice(at, 0, { point: place.coordinates!, place });
    drive += extra;
    visit += visitEstimate(place);
    chosen.add(place.id);
    for (const id of place.categoryIds) perCategory.set(id, (perCategory.get(id) ?? 0) + 1);
  };
  const costOf = (place: Place) => bestInsert(route, place.coordinates!, openEnd).extra + visitEstimate(place);
  // Favors variety: a third temple in a row costs more than a first beach.
  const weighted = (place: Place) => {
    const repeats = place.categoryIds.reduce((sum, id) => sum + (perCategory.get(id) ?? 0), 0);
    return (costOf(place) * (1 + 0.3 * repeats)) / appeal(place);
  };
  const cheapest = (candidates: Place[], score: (place: Place) => number) =>
    candidates.reduce<Place | null>((best, place) => (!best || score(place) < score(best) ? place : best), null);

  // First reach every chosen region once, nearest first, so a long trip does not stay in the first area only.
  const dropped: Suggestion['dropped'] = [];
  const waiting = new Set(regionIds.filter((id) => pool.some((place) => regionOf(place) === id)));
  while (waiting.size) {
    const options = pool.filter((place) => waiting.has(regionOf(place) ?? ''));
    const next = cheapest(options, (place) => costOf(place) / appeal(place))!;
    const region = regionOf(next)!;
    waiting.delete(region);
    const cost = costOf(next);
    if (drive + visit + cost <= budget && chosen.size < cap) add(next);
    else dropped.push({ regionId: region, daysNeeded: Math.ceil((drive + visit + cost) / (DAY_MINUTES * SLACK)) });
  }

  // Then fill the remaining time with the cheapest, most varied places near the route.
  const reached = new Set(regionIds.filter((id) => !dropped.some((entry) => entry.regionId === id)));
  const inReach = pool.filter((place) => reached.has(regionOf(place) ?? ''));
  for (;;) {
    if (chosen.size >= cap) break;
    const fitting = inReach.filter((place) => !chosen.has(place.id) && drive + visit + costOf(place) <= budget);
    const next = cheapest(fitting, weighted);
    if (!next) break;
    add(next);
  }

  const ids = route.flatMap((stop) => (stop.place ? [Number(stop.place.id)] : []));
  const more = pool
    .filter((place) => !chosen.has(place.id))
    .map((place) => ({ id: Number(place.id), cost: costOf(place) }))
    .sort((a, b) => a.cost - b.cost)
    .map((entry) => entry.id);
  return { ids, driveMinutes: Math.round(drive), visitMinutes: visit, dropped, more };
}
