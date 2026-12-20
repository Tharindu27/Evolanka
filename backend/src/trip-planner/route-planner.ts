import type { PlannerHotel } from './data/hotels.seed';
import type { Town } from './data/towns';
import { clock, type OpeningHours } from './opening-hours';
import {
  distanceKm,
  estimateKm,
  estimateMinutes,
  type Point,
  type RoadTable,
} from './road/road-table';

// Turns an unordered set of places into a day-by-day trip:
// 1. the visiting order (nearest neighbour, then 2-opt) on real road times,
// 2. clusters: runs of places close enough to explore from one stay,
// 3. the days each cluster gets, for a fixed or a flexible trip,
// 4. a timed schedule for every day that respects each place's opening hours,
// 5. the stays near every cluster the traveler sleeps in.
// Road distances come from the RoadTable (real roads where known, estimates otherwise),
// indexed 0 = start, 1..n = places, n + 1 = end (when the trip has one).

export { distanceKm } from './road/road-table';
export type { Point } from './road/road-table';

export type StartPoint = Point & { name: string };

export type CountMode = 'travel' | 'destination';

export type PlannerPlace = Point & {
  id: number;
  name: string;
  district: string | null;
  image: string | null;
  categories: string[];
  visitMinutes: number;
  hours: OpeningHours;
};

export type PlanHotel = PlannerHotel & { distanceKm: number };

export type PlanStop = Point & {
  id: number;
  name: string;
  district: string | null;
  image: string | null;
  categories: string[];
  visitMinutes: number;
  hours: string;
};

export type NearbyPlace = {
  id: number;
  name: string;
  district: string | null;
  image: string | null;
  km: number;
};

export type DriveKind = 'local' | 'arrival' | 'transfer' | 'return';

export type PlanItem =
  | {
      type: 'drive';
      kind: DriveKind;
      from: string;
      to: string;
      km: number;
      minutes: number;
      depart: number; // minutes after midnight
      arrive: number;
      measured: boolean;
    }
  | {
      type: 'visit';
      placeId: number;
      name: string;
      image: string | null;
      arrive: number;
      start: number;
      end: number;
      hours: string;
      note: string | null;
    }
  | { type: 'lunch'; start: number; end: number };

export type PlanDay = {
  index: number; // calendar day, from 1
  number: number | null; // counted trip day; null for a travel day the traveler chose not to count
  kind: 'explore' | 'travel' | 'free';
  clusterIndex: number | null;
  title: string;
  items: PlanItem[];
  // Where the night is spent: a cluster index, or null on the last day.
  stayCluster: number | null;
};

export type PlanCluster = {
  index: number;
  name: string;
  district: string;
  center: Point;
  stops: PlanStop[];
  dayFrom: number;
  dayTo: number;
  days: number;
  nights: number;
  hours: number;
  hotels: PlanHotel[];
  nearby: NearbyPlace[];
  // The hotel the days start and end at: the traveler's choice, or the nearest suggestion. Null with no overnight.
  stayHotelId: string | null;
};

export type PlanTown = Point & { id: string; name: string; district: string };

export type PlanLeg = {
  kind: 'arrival' | 'transfer' | 'return';
  from: string;
  to: string;
  toCluster: number | null;
  distanceKm: number;
  driveMinutes: number;
  measured: boolean;
  // A travel day of its own that the traveler chose not to count.
  ownDay: boolean;
  towns: PlanTown[];
};

export type UnscheduledPlace = { id: number; name: string; reason: string };

export type TripPlan = {
  version: 2;
  start: StartPoint;
  end: StartPoint | null;
  countMode: CountMode;
  days: number; // counted trip days
  totalDays: number; // calendar days, including travel days that are not counted
  recommendedDays: number;
  totalKm: number;
  driveMinutes: number;
  roadSource: RoadTable['source'];
  clusters: PlanCluster[];
  legs: PlanLeg[];
  schedule: PlanDay[];
  unscheduled: UnscheduledPlace[];
  // The whole route as [lat, lng] pairs: real roads when lineMeasured, otherwise straight lines.
  line: [number, number][];
  lineMeasured: boolean;
  warnings: string[];
};

export type PlanInput = {
  start: StartPoint;
  end: StartPoint | null;
  places: PlannerPlace[];
  // Omitted for flexible trips: the plan then takes as many days as the places need.
  requestedDays?: number;
  countMode: CountMode;
  // YYYY-MM-DD; with it, weekly closing days are respected.
  startDate?: string | null;
  road: RoadTable;
  towns: Town[];
  hotels: PlannerHotel[];
  // Every routable place, for "nearby places you could add" suggestions.
  catalog?: PlannerPlace[];
  // Hotels the traveler chose (or wants kept): each becomes the stay of the area it is nearest to.
  // In the road table they follow the end point, in this order.
  preferredStays?: PlannerHotel[];
};

export const MAX_DAYS = 30;
export const DAY_START = 8 * 60;
export const DAY_END = 18 * 60;
const EVENING_LIMIT = 20 * 60 + 30; // the latest a final drive may arrive
const LUNCH_AT = 12 * 60 + 30;
const LUNCH_FROM = 11 * 60 + 45; // the earliest lunch on arrival somewhere
const LUNCH_LAST = 14 * 60 + 30; // no lunch break is planned after this
const LUNCH_MINUTES = 60;
export const CLUSTER_HOP_KM = 55; // a road hop longer than this starts a new cluster
// In "destination days only" mode, drives longer than this become their own, uncounted, travel day.
export const LONG_DRIVE_MINUTES = 180;
// A drive home longer than this gets a departure day of its own instead of an evening drive.
export const LONG_RETURN_MINUTES = 150;
const MIN_VISIT_MINUTES = 30;
const SEARCH_LIMIT = 8; // exhaustive day search up to this many open places, greedy beyond
const NODE_LIMIT = 60_000;
const HOTEL_RADIUS_KM = 25;
const MAX_HOTELS = 6;
const MIN_HOTELS = 3;
const HOTEL_FALLBACK_KM = 70;
const MAX_TRANSIT_TOWNS = 6;
const NEARBY_KM = 30;
const MAX_NEARBY = 3;

const round1 = (value: number) => Math.round(value * 10) / 10;
const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? '' : 's'}`;

// ----- Ordering and clustering -----

// Visiting order of nodes 1..n from node 0: nearest neighbour, then 2-opt until no reversal helps.
// With an end node the path must finish there; without one the path end is free.
export const orderNodes = (
  count: number,
  cost: (from: number, to: number) => number,
  end: number | null = null,
): number[] => {
  const remaining = Array.from({ length: count }, (_, index) => index + 1);
  const route: number[] = [];
  let current = 0;
  while (remaining.length) {
    let best = 0;
    for (let i = 1; i < remaining.length; i++)
      if (cost(current, remaining[i]) < cost(current, remaining[best]))
        best = i;
    current = remaining.splice(best, 1)[0];
    route.push(current);
  }

  const node = (i: number) => (i < 0 ? 0 : route[i]);
  const tail = (i: number, j: number) =>
    j + 1 < route.length
      ? cost(node(i), route[j + 1])
      : end !== null
        ? cost(node(i), end)
        : 0;
  let improved = true;
  for (let pass = 0; improved && pass < 50; pass++) {
    improved = false;
    for (let i = 0; i < route.length - 1; i++) {
      for (let j = i + 1; j < route.length; j++) {
        const before = cost(node(i - 1), node(i)) + tail(j, j);
        const after = cost(node(i - 1), node(j)) + tail(i, j);
        if (after < before - 1e-9) {
          route.splice(i, j - i + 1, ...route.slice(i, j + 1).reverse());
          improved = true;
        }
      }
    }
  }
  return route;
};

// Splits an ordered route wherever consecutive stops are far apart by road.
export const splitIntoGroups = <T>(
  route: T[],
  gapKm: (a: T, b: T) => number,
  hopKm = CLUSTER_HOP_KM,
): T[][] => {
  const groups: T[][] = [];
  route.forEach((stop, index) => {
    if (index === 0 || gapKm(route[index - 1], stop) > hopKm)
      groups.push([stop]);
    else groups[groups.length - 1].push(stop);
  });
  return groups;
};

// Merges neighbouring groups, smallest gap first, until there are at most maxGroups.
export const mergeGroups = <T>(
  groups: T[][],
  maxGroups: number,
  gapKm: (a: T, b: T) => number,
): T[][] => {
  const merged = groups.map((group) => [...group]);
  while (merged.length > Math.max(1, maxGroups)) {
    let best = 0;
    for (let i = 1; i < merged.length - 1; i++) {
      if (
        gapKm(merged[i].at(-1)!, merged[i + 1][0]) <
        gapKm(merged[best].at(-1)!, merged[best + 1][0])
      )
        best = i;
    }
    merged.splice(best, 2, [...merged[best], ...merged[best + 1]]);
  }
  return merged;
};

// Gives every group at least one day, then hands the rest to the groups that need them most.
export const allocateDays = (needs: number[], totalDays: number) => {
  const allocation = needs.map(() => 1);
  for (let left = totalDays - needs.length; left > 0; left--) {
    let best = 0;
    for (let i = 1; i < needs.length; i++)
      if (needs[i] / allocation[i] > needs[best] / allocation[best]) best = i;
    allocation[best] += 1;
  }
  return allocation;
};

export const centroid = (points: Point[]): Point => ({
  lat: points.reduce((sum, point) => sum + point.lat, 0) / points.length,
  lng: points.reduce((sum, point) => sum + point.lng, 0) / points.length,
});

// ----- Towns and stays -----

// The town an area is named after: the nearest town, or a city almost as near (Kandy rather than a suburb of it).
const CITY_PREFERENCE_KM = 12;
const nearestTown = (point: Point, towns: Town[]) => {
  const candidates = towns
    .filter((town) => town.kind !== 'airport')
    .map((town) => ({ town, km: distanceKm(point, town) }))
    .sort((a, b) => a.km - b.km);
  const city = candidates.find(
    ({ town, km }) =>
      town.kind === 'city' && km <= candidates[0].km + CITY_PREFERENCE_KM,
  );
  return (city ?? candidates[0]).town;
};

// Towns inside a corridor along the straight line a -> b, in the order the traveler reaches them.
export const townsAlong = (a: Point, b: Point, towns: Town[]): PlanTown[] => {
  const length = distanceKm(a, b);
  if (length < 15) return [];
  const corridor = Math.min(18, Math.max(8, length * 0.12));
  const endGap = Math.min(8, length * 0.15);

  const kmPerLng = 111.32 * Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  const bx = (b.lng - a.lng) * kmPerLng;
  const by = (b.lat - a.lat) * 110.57;
  const lengthSq = bx * bx + by * by;

  return towns
    .filter((town) => town.kind !== 'airport')
    .map((town) => {
      const px = (town.lng - a.lng) * kmPerLng;
      const py = (town.lat - a.lat) * 110.57;
      const t = (px * bx + py * by) / lengthSq;
      const offset = Math.abs(px * by - py * bx) / Math.sqrt(lengthSq);
      return { town, t, offset };
    })
    .filter(
      ({ town, t, offset }) =>
        t > 0 &&
        t < 1 &&
        offset <= corridor &&
        distanceKm(town, a) > endGap &&
        distanceKm(town, b) > endGap,
    )
    .sort((x, y) => x.t - y.t)
    .filter(
      (entry, index, list) =>
        index === 0 || distanceKm(list[index - 1].town, entry.town) > 4,
    )
    .map(({ town }) => ({
      id: town.id,
      name: town.name,
      district: town.district,
      lat: town.lat,
      lng: town.lng,
    }))
    .slice(0, MAX_TRANSIT_TOWNS);
};

export const hotelsNear = (
  center: Point,
  hotels: PlannerHotel[],
): PlanHotel[] => {
  const byDistance = hotels
    .map((hotel) => ({
      ...hotel,
      distanceKm: round1(distanceKm(center, hotel)),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);
  const close = byDistance
    .filter((hotel) => hotel.distanceKm <= HOTEL_RADIUS_KM)
    .slice(0, MAX_HOTELS);
  if (close.length >= MIN_HOTELS) return close;
  return byDistance
    .filter((hotel) => hotel.distanceKm <= HOTEL_FALLBACK_KM)
    .slice(0, MIN_HOTELS);
};

// ----- Day scheduling -----

// A place the traveler can be at: a node of the road table, or a cluster's stay (no node).
type Spot = { name: string; point: Point; node: number | null };

type Stop = PlannerPlace & { node: number };

type Move = { km: number; minutes: number; measured: boolean };

type Visit = {
  stop: Stop;
  lunch: [number, number] | null;
  // Lunch is taken on arrival at the place rather than before setting off.
  lunchAfterDrive: boolean;
  // Lunch time falls inside this visit and there is no room for a separate break.
  skippedLunch: boolean;
  depart: number;
  drive: Move;
  arrive: number;
  start: number;
  end: number;
  shortened: boolean;
};

type DayOptions = {
  from: Spot;
  fromKind: DriveKind;
  startTime: number;
  dayEnd: number;
  weekday: number | null;
  maxVisits: number;
};

type DayResult = {
  visits: Visit[];
  endTime: number;
  endSpot: Spot;
  km: number; // the day's driving, the drive back to the stay included
};

const spotOf = (stop: Stop): Spot => ({
  name: stop.name,
  point: stop,
  node: stop.node,
});

const makeMover =
  (road: RoadTable) =>
  (a: Spot, b: Spot): Move => {
    if (a.node !== null && b.node !== null)
      return {
        km: round1(road.km(a.node, b.node)),
        minutes: Math.round(road.minutes(a.node, b.node)),
        measured: road.measured(a.node, b.node),
      };
    return {
      km: estimateKm(a.point, b.point),
      minutes: estimateMinutes(a.point, b.point),
      measured: false,
    };
  };

const windowOf = (stop: PlannerPlace) =>
  stop.hours.allDay
    ? { open: 0, close: 24 * 60 }
    : { open: stop.hours.open, close: stop.hours.close };

// When the traveler could see a place after `time`, or null if it cannot fit in the day.
// Lunch is an hour around midday: before setting off, or on arrival. When a break would push the
// visit past closing time, the visit goes ahead and the traveler is told to carry something to eat.
const tryVisit = (
  move: (a: Spot, b: Spot) => Move,
  from: Spot,
  stop: Stop,
  time: number,
  hadLunch: boolean,
  options: DayOptions,
): Visit | null => {
  if (
    options.weekday !== null &&
    stop.hours.closedDays.includes(options.weekday)
  )
    return null;
  const drive = move(from, spotOf(stop));
  const { open, close } = windowOf(stop);
  const length = Math.min(
    stop.visitMinutes,
    Math.max(MIN_VISIT_MINUTES, close - open),
  );

  const attempt = (withLunch: boolean): Visit | null => {
    let depart = time;
    let lunch: [number, number] | null = null;
    let lunchAfterDrive = false;
    if (withLunch && depart >= LUNCH_AT && depart <= LUNCH_LAST) {
      lunch = [depart, depart + LUNCH_MINUTES];
      depart += LUNCH_MINUTES;
    }
    const arrive = depart + drive.minutes;
    let ready = arrive;
    if (withLunch && !lunch && arrive >= LUNCH_FROM && arrive <= LUNCH_LAST) {
      lunch = [arrive, arrive + LUNCH_MINUTES];
      lunchAfterDrive = true;
      ready = arrive + LUNCH_MINUTES;
    }
    const start = Math.max(ready, open);
    const end = start + length;
    if (end > Math.min(close, options.dayEnd)) return null;
    return {
      stop,
      lunch,
      lunchAfterDrive,
      skippedLunch: false,
      depart,
      drive,
      arrive,
      start,
      end,
      shortened: length < stop.visitMinutes,
    };
  };

  if (hadLunch) return attempt(false);
  const withLunch = attempt(true);
  if (withLunch) return withLunch;
  const without = attempt(false);
  if (!without) return null;
  return {
    ...without,
    skippedLunch: without.start < LUNCH_LAST && without.end > LUNCH_AT,
  };
};

const DAY_CANDIDATES = 8; // the different days kept for each step of the area search
const BEAM_WIDTH = 24; // the partial plans an area search keeps after each day

type Move_ = (a: Spot, b: Spot) => Move;

// The days that could be planned from `options.from` over `remaining`: for each set of places,
// the order with the least driving (the drive back to the stay included). Most places first,
// then least driving.
const dayCandidates = (
  move: Move_,
  remaining: Stop[],
  options: DayOptions,
  base: Spot,
): DayResult[] => {
  const bySet = new Map<string, DayResult>();
  const record = (visits: Visit[], end: number) => {
    const last = visits.at(-1);
    const endSpot = last ? spotOf(last.stop) : options.from;
    // A day without visits still drives to the stay when it starts elsewhere.
    const km =
      visits.reduce((sum, visit) => sum + visit.drive.km, 0) +
      move(endSpot, base).km;
    const key = visits
      .map((visit) => visit.stop.id)
      .sort((x, y) => x - y)
      .join(',');
    const known = bySet.get(key);
    if (
      !known ||
      km < known.km - 0.05 ||
      (Math.abs(km - known.km) <= 0.05 && end < known.endTime)
    )
      bySet.set(key, {
        visits,
        endTime: last ? end : options.startTime,
        endSpot,
        km,
      });
  };

  if (remaining.length <= SEARCH_LIMIT) {
    let nodes = 0;
    const search = (
      at: Spot,
      time: number,
      hadLunch: boolean,
      visits: Visit[],
      used: Set<number>,
    ) => {
      record(visits, time);
      if (visits.length >= options.maxVisits || ++nodes > NODE_LIMIT) return;
      for (const stop of remaining) {
        if (used.has(stop.id)) continue;
        const visit = tryVisit(move, at, stop, time, hadLunch, options);
        if (!visit) continue;
        used.add(stop.id);
        search(
          spotOf(stop),
          visit.end,
          hadLunch || visit.lunch !== null,
          [...visits, visit],
          used,
        );
        used.delete(stop.id);
      }
    };
    search(options.from, options.startTime, false, [], new Set());
  } else {
    // Greedy: always the place that can be finished soonest.
    let at = options.from;
    let time = options.startTime;
    let hadLunch = false;
    const visits: Visit[] = [];
    const left = [...remaining];
    while (visits.length < options.maxVisits) {
      const next = left
        .map((stop) => tryVisit(move, at, stop, time, hadLunch, options))
        .filter((visit): visit is Visit => visit !== null)
        .sort((x, y) => x.end - y.end)[0];
      if (!next) break;
      visits.push(next);
      left.splice(left.indexOf(next.stop), 1);
      at = spotOf(next.stop);
      time = next.end;
      hadLunch ||= next.lunch !== null;
    }
    record(visits, time);
  }

  return [...bySet.values()]
    .sort((x, y) => y.visits.length - x.visits.length || x.km - y.km)
    .slice(0, DAY_CANDIDATES);
};

type ClusterRun = { days: DayResult[]; leftover: Stop[]; km: number };

type ClusterOptions = {
  stops: Stop[];
  base: Spot;
  available: number | null; // null: as many days as needed
  firstFrom: Spot;
  firstKind: DriveKind;
  weekdayOf: (dayOffset: number) => number | null;
};

type AreaState = ClusterRun & { done: boolean; emptyStreak: number };

const seenCount = (state: AreaState) =>
  state.days.reduce((sum, day) => sum + day.visits.length, 0);

// Plans an area day by day, keeping several partial plans, so that a full first day never
// leaves a lone place for a later round trip. Fewest places left out wins, then (when the
// days are open) the fewest days, then the least driving.
const runCluster = (
  move: Move_,
  options: ClusterOptions,
  spread: boolean,
): ClusterRun => {
  const flexible = options.available === null;
  const limit = options.available ?? options.stops.length + 7;
  let beam: AreaState[] = [
    {
      days: [],
      leftover: [...options.stops],
      km: 0,
      done: false,
      emptyStreak: 0,
    },
  ];
  const finished: AreaState[] = [];

  for (let day = 0; day < limit && beam.length; day++) {
    const daysLeft = flexible ? 1 : options.available! - day;
    const weekday = options.weekdayOf(day);
    const next: AreaState[] = [];
    for (const state of beam) {
      const candidates = dayCandidates(
        move,
        state.leftover,
        {
          from: day === 0 ? options.firstFrom : options.base,
          fromKind: day === 0 ? options.firstKind : 'local',
          startTime: DAY_START,
          dayEnd: DAY_END,
          weekday,
          maxVisits:
            spread && !flexible
              ? Math.ceil(state.leftover.length / Math.max(1, daysLeft))
              : Infinity,
        },
        options.base,
      );
      for (const candidate of candidates) {
        const seen = new Set(candidate.visits.map((visit) => visit.stop.id));
        const leftover = state.leftover.filter((stop) => !seen.has(stop.id));
        let emptyStreak = candidate.visits.length ? 0 : state.emptyStreak;
        let done = flexible && !leftover.length;
        if (!candidate.visits.length && day > 0) {
          emptyStreak++;
          // Nothing fits even on a full day: only a weekly closure can explain it, so try a few more days.
          if (flexible && (weekday === null || emptyStreak >= 7)) done = true;
        }
        const grown: AreaState = {
          days: [...state.days, candidate],
          leftover,
          km: state.km + candidate.km,
          done,
          emptyStreak,
        };
        (done ? finished : next).push(grown);
      }
    }
    // One plan per set of places seen so far: the one with the least driving.
    const bySet = new Map<string, AreaState>();
    for (const state of next) {
      const key = state.leftover
        .map((stop) => stop.id)
        .sort((x, y) => x - y)
        .join(',');
      const known = bySet.get(key);
      if (!known || state.km < known.km) bySet.set(key, state);
    }
    beam = [...bySet.values()]
      .sort((x, y) => seenCount(y) - seenCount(x) || x.km - y.km)
      .slice(0, BEAM_WIDTH);
  }
  finished.push(...beam);

  const usedDays = (state: AreaState) => {
    if (!flexible) return state.days.length;
    let count = state.days.length;
    while (count > 1 && !state.days[count - 1].visits.length) count--;
    return count;
  };
  const best = finished.sort(
    (x, y) =>
      x.leftover.length - y.leftover.length ||
      usedDays(x) - usedDays(y) ||
      x.km - y.km,
  )[0];
  // A flexible run never keeps trailing empty days.
  return {
    days: best.days.slice(0, usedDays(best)),
    leftover: best.leftover,
    km: best.km,
  };
};

// Spreads the places evenly over the days when there is room, without losing any to the spreading.
const scheduleCluster = (move: Move_, options: ClusterOptions): ClusterRun => {
  if (options.available === null) return runCluster(move, options, false);
  const spread = runCluster(move, options, true);
  const packed = runCluster(move, options, false);
  if (packed.leftover.length !== spread.leftover.length)
    return packed.leftover.length < spread.leftover.length ? packed : spread;
  // Same places either way: spreading only wins when it does not add driving.
  return spread.km <= packed.km + 0.5 ? spread : packed;
};

const visitNote = (visit: Visit) => {
  const notes: string[] = [];
  const ready = visit.arrive + (visit.lunchAfterDrive ? LUNCH_MINUTES : 0);
  if (visit.start - ready >= 15)
    notes.push(`Opens at ${clock(visit.start)}, so a short wait on arrival.`);
  if (visit.shortened)
    notes.push(
      `Open for less time than a full visit takes, so this is a shorter visit.`,
    );
  if (visit.skippedLunch)
    notes.push(
      'Little time for a lunch break today, so carry something to eat.',
    );
  if (visit.stop.hours.assumed)
    notes.push('Opening hours not confirmed; usual hours assumed.');
  return notes.length ? notes.join(' ') : null;
};

const driveItem = (
  kind: DriveKind,
  from: Spot,
  to: Spot,
  move: Move,
  depart: number,
): PlanItem => ({
  type: 'drive',
  kind,
  from: from.name,
  to: to.name,
  km: move.km,
  minutes: move.minutes,
  depart,
  arrive: depart + move.minutes,
  measured: move.measured,
});

// The timed items of one day: drives, visits and lunch, ending back at the stay when there is one.
const itemsOf = (
  move: (a: Spot, b: Spot) => Move,
  day: DayResult,
  from: Spot,
  fromKind: DriveKind,
  startTime: number,
  stay: Spot | null,
): { items: PlanItem[]; endTime: number; shortKm: number } => {
  const items: PlanItem[] = [];
  let shortKm = 0; // hops too short for a drive of their own, still part of the distance
  let at = from;
  let time = startTime;
  let hadLunch = false;
  day.visits.forEach((visit, index) => {
    const lunch: PlanItem | null = visit.lunch
      ? { type: 'lunch', start: visit.lunch[0], end: visit.lunch[1] }
      : null;
    if (lunch && !visit.lunchAfterDrive) items.push(lunch);
    const to = spotOf(visit.stop);
    // A place a couple of minutes from where the traveler is needs no drive of its own.
    if (visit.drive.minutes < 3) shortKm += visit.drive.km;
    else
      items.push(
        driveItem(
          index === 0 ? fromKind : 'local',
          at,
          to,
          visit.drive,
          visit.depart,
        ),
      );
    if (lunch && visit.lunchAfterDrive) items.push(lunch);
    items.push({
      type: 'visit',
      placeId: visit.stop.id,
      name: visit.stop.name,
      image: visit.stop.image,
      arrive: visit.arrive,
      start: visit.start,
      end: visit.end,
      hours: visit.stop.hours.label,
      note: visitNote(visit),
    });
    at = to;
    time = visit.end;
    hadLunch ||= visit.lunch !== null || visit.skippedLunch;
  });
  // Lunch after the last visit when the day's sightseeing ends around midday.
  if (
    !hadLunch &&
    day.visits.length &&
    time >= LUNCH_AT &&
    time <= LUNCH_LAST
  ) {
    items.push({ type: 'lunch', start: time, end: time + LUNCH_MINUTES });
    time += LUNCH_MINUTES;
  }
  const back = stay ? move(at, stay) : null;
  // A stay a couple of minutes away needs no drive of its own.
  if (stay && back && back.minutes >= 3) {
    items.push(
      driveItem(day.visits.length ? 'local' : fromKind, at, stay, back, time),
    );
    time += back.minutes;
  } else if (back) shortKm += back.km;
  return { items, endTime: time, shortKm };
};

const weekdayOf = (
  startDate: string | null | undefined,
  calendarIndex: number,
) => {
  if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return null;
  const date = new Date(`${startDate}T00:00:00.000Z`);
  return (date.getUTCDay() + calendarIndex - 1) % 7;
};

const toPlanStop = (place: PlannerPlace): PlanStop => ({
  id: place.id,
  name: place.name,
  district: place.district,
  image: place.image,
  categories: place.categories,
  visitMinutes: place.visitMinutes,
  hours: place.hours.label,
  lat: place.lat,
  lng: place.lng,
});

// ----- The plan -----

export const planTrip = (input: PlanInput): TripPlan => {
  const { start, end, places, road, countMode } = input;
  const move = makeMover(road);
  const warnings: string[] = [];
  const n = places.length;
  const endNode = end ? n + 1 : null;
  const stops: Stop[] = places.map((place, index) => ({
    ...place,
    node: index + 1,
  }));
  const startSpot: Spot = { name: start.name, point: start, node: 0 };
  let shortHopKm = 0;
  const endSpot: Spot | null = end
    ? { name: end.name, point: end, node: endNode }
    : null;

  // 1. Order on road time, the same both ways so 2-opt reversals stay valid.
  const cost = (a: number, b: number) =>
    (road.minutes(a, b) + road.minutes(b, a)) / 2;
  const route = orderNodes(n, cost, endNode).map((node) => stops[node - 1]);

  // 2. Clusters.
  const gap = (a: Stop, b: Stop) => road.km(a.node, b.node);
  let groups = splitIntoGroups(route, gap);

  const returnMinutes = (group: Stop[]) =>
    end ? road.minutes(group.at(-1)!.node, endNode!) : 0;
  // Fixed-length trips set aside a departure day when the drive home is long.
  const departureDay = (group: Stop[]) =>
    end !== null && returnMinutes(group) > LONG_RETURN_MINUTES;

  // Where each area's days start and end: a preferred hotel near it, else the nearest suggested hotel.
  const firstStayNode = n + 1 + (end ? 1 : 0);
  type Stay = { hotel: PlanHotel; node: number | null };
  const staysOf = (list: Stop[][]): (Stay | null)[] => {
    const centers = list.map((group) => centroid(group));
    const assigned: (Stay | null)[] = list.map(() => null);
    (input.preferredStays ?? []).forEach((hotel, k) => {
      let best = -1;
      let bestKm = Infinity;
      centers.forEach((center, i) => {
        const km = distanceKm(center, hotel);
        if (km < bestKm) {
          bestKm = km;
          best = i;
        }
      });
      const current = assigned[best];
      if (
        best >= 0 &&
        bestKm <= HOTEL_FALLBACK_KM &&
        (!current || bestKm < current.hotel.distanceKm)
      )
        assigned[best] = {
          hotel: { ...hotel, distanceKm: round1(bestKm) },
          node: firstStayNode + k,
        };
    });
    return centers.map((center, i) => {
      if (assigned[i]) return assigned[i];
      const nearest = hotelsNear(center, input.hotels)[0];
      return nearest ? { hotel: nearest, node: null } : null;
    });
  };
  const stayFor = (stay: Stay | null, group: Stop[]): Spot =>
    stay
      ? { name: stay.hotel.name, point: stay.hotel, node: stay.node }
      : {
          name: `your stay near ${nearestTown(centroid(group), input.towns).name}`,
          point: centroid(group),
          node: null,
        };

  type Context = {
    stay: Stay | null;
    base: Spot;
    firstFrom: Spot;
    firstKind: DriveKind;
    ownTravelDay: boolean;
    transfer: Move;
  };
  const contexts = (list: Stop[][]): Context[] => {
    const stays = staysOf(list);
    return list.map((group, index) => {
      const base = stayFor(stays[index], group);
      // The morning drive leaves the previous stay. Without road data for that hotel, the distance is
      // measured from the previous area's last place, which is close by.
      const previousStay =
        index === 0 ? null : stayFor(stays[index - 1], list[index - 1]);
      const previous: Spot =
        index === 0
          ? startSpot
          : previousStay!.node !== null
            ? previousStay!
            : { ...spotOf(list[index - 1].at(-1)!), name: previousStay!.name };
      const transfer = move(previous, spotOf(group[0]));
      const ownTravelDay =
        countMode === 'destination' && transfer.minutes > LONG_DRIVE_MINUTES;
      return {
        stay: stays[index],
        base,
        // A traveler who drove the day before starts the cluster from the stay.
        firstFrom: ownTravelDay ? base : previous,
        firstKind: index === 0 ? 'arrival' : 'transfer',
        ownTravelDay,
        transfer,
      };
    });
  };

  const needsOf = (list: Stop[][]) => {
    const ctx = contexts(list);
    return list.map(
      (group, index) =>
        runCluster(
          move,
          {
            stops: group,
            base: ctx[index].base,
            available: null,
            firstFrom: ctx[index].firstFrom,
            firstKind: ctx[index].firstKind,
            weekdayOf: () => null,
          },
          false,
        ).days.length,
    );
  };

  const countedDeparture = (list: Stop[][]) =>
    countMode === 'travel' && departureDay(list.at(-1)!);
  let needs = needsOf(groups);
  let recommendedDays =
    needs.reduce((sum, need) => sum + need, 0) +
    (countedDeparture(groups) ? 1 : 0);

  let allocation: (number | null)[];
  let reserveDeparture = false;
  if (input.requestedDays === undefined) {
    allocation = groups.map(() => null);
  } else {
    const requested = input.requestedDays;
    reserveDeparture = countedDeparture(groups) && requested >= 2;
    const available = Math.max(1, requested - (reserveDeparture ? 1 : 0));
    if (groups.length > available) {
      groups = mergeGroups(groups, available, gap);
      warnings.push(
        `Your places spread over more areas than ${plural(requested, 'day')} allow, so nearby areas were combined. Expect longer drives on some days.`,
      );
      needs = needsOf(groups);
      reserveDeparture = countedDeparture(groups) && requested >= 2;
      recommendedDays =
        needs.reduce((sum, need) => sum + need, 0) +
        (countedDeparture(groups) ? 1 : 0);
    }
    allocation = allocateDays(
      needs,
      Math.max(groups.length, requested - (reserveDeparture ? 1 : 0)),
    );
    if (recommendedDays > requested)
      warnings.push(
        `This is a busy plan: about ${plural(recommendedDays, 'day')} would give every place enough time.`,
      );
  }

  // 3. Lay the days out on the calendar.
  const ctx = contexts(groups);
  const schedule: PlanDay[] = [];
  const legs: PlanLeg[] = [];
  const clusters: PlanCluster[] = [];
  const unscheduled: UnscheduledPlace[] = [];
  let calendar = 0;
  let counted = 0;

  const pushDay = (
    day: Omit<PlanDay, 'index' | 'number'>,
    isCounted: boolean,
  ) => {
    calendar += 1;
    if (isCounted) counted += 1;
    schedule.push({
      ...day,
      index: calendar,
      number: isCounted ? counted : null,
    });
    return schedule.at(-1)!;
  };

  const legTowns = (from: Point, to: Point, skip: string[]) =>
    townsAlong(from, to, input.towns).filter(
      (town) => !skip.includes(town.name),
    );

  groups.forEach((group, index) => {
    const context = ctx[index];
    const town = nearestTown(centroid(group), input.towns);
    const previousName = index === 0 ? start.name : clusters[index - 1].name;
    const previousPoint = index === 0 ? start : clusters[index - 1].center;

    legs.push({
      kind: index === 0 ? 'arrival' : 'transfer',
      from: previousName,
      to: town.name,
      toCluster: index,
      distanceKm: context.transfer.km,
      driveMinutes: context.transfer.minutes,
      measured: context.transfer.measured,
      ownDay: context.ownTravelDay,
      towns: legTowns(previousPoint, group[0], [previousName, town.name]),
    });

    if (context.ownTravelDay) {
      const from: Spot = index === 0 ? startSpot : ctx[index - 1].base;
      // Measured between the two areas' places, so it uses road data where there is some.
      const drive = context.transfer;
      pushDay(
        {
          kind: 'travel',
          clusterIndex: index,
          title:
            index === 0
              ? `Arrival: travel to ${town.name}`
              : `Travel day to ${town.name}`,
          items: [
            driveItem(
              index === 0 ? 'arrival' : 'transfer',
              from,
              context.base,
              drive,
              DAY_START,
            ),
          ],
          stayCluster: index,
        },
        false,
      );
    }

    const firstCalendar = calendar + 1;
    const run = scheduleCluster(move, {
      stops: group,
      base: context.base,
      available: allocation[index],
      firstFrom: context.firstFrom,
      firstKind: context.firstKind,
      weekdayOf: (offset) => weekdayOf(input.startDate, firstCalendar + offset),
    });

    let visitMinutes = 0;
    let driveMinutes = 0;
    const visited: Stop[] = [];
    run.days.forEach((day, offset) => {
      const from = offset === 0 ? context.firstFrom : context.base;
      const fromKind = offset === 0 ? context.firstKind : 'local';
      const { items, shortKm } = itemsOf(
        move,
        day,
        from,
        fromKind,
        DAY_START,
        context.base,
      );
      shortHopKm += shortKm;
      for (const item of items) {
        if (item.type === 'drive') driveMinutes += item.minutes;
        if (item.type === 'visit') visitMinutes += item.end - item.start;
      }
      visited.push(...day.visits.map((visit) => visit.stop));
      pushDay(
        {
          kind: day.visits.length
            ? 'explore'
            : offset === 0 && from !== context.base
              ? 'travel'
              : 'free',
          clusterIndex: index,
          title: day.visits.length
            ? `Explore around ${town.name}`
            : offset === 0 && from !== context.base
              ? `Travel to ${town.name}`
              : `Free day near ${town.name}`,
          items,
          stayCluster: index,
        },
        true,
      );
    });

    for (const stop of run.leftover)
      unscheduled.push({
        id: stop.id,
        name: stop.name,
        reason:
          allocation[index] === null
            ? `Its opening hours (${stop.hours.label}) leave no time for a visit on these days.`
            : `Did not fit into the ${plural(allocation[index], 'day')} given to the ${town.name} area.`,
      });

    const center = centroid(group);
    clusters.push({
      index,
      name: town.name,
      district: town.district,
      center: {
        lat: Math.round(center.lat * 1000) / 1000,
        lng: Math.round(center.lng * 1000) / 1000,
      },
      stops: [...visited, ...run.leftover].map(toPlanStop),
      dayFrom: firstCalendar,
      dayTo: calendar,
      days: run.days.length,
      nights: 0,
      hours: round1((visitMinutes + driveMinutes) / 60),
      hotels: [],
      nearby: [],
      stayHotelId: context.stay?.hotel.id ?? null,
    });
  });

  // Two clusters can share a nearest town; number them so they stay distinguishable.
  const seen = new Map<string, number>();
  clusters.forEach((cluster) => {
    const count = (seen.get(cluster.name) ?? 0) + 1;
    seen.set(cluster.name, count);
    if (count > 1) cluster.name = `${cluster.name} ${count}`;
  });

  // 4. The end of the trip.
  const lastDay = schedule.at(-1)!;
  const lastCluster = clusters.at(-1)!;
  const lastBase = ctx.at(-1)!.base;
  // The final day ends where its last visit ends, not back at the stay.
  const dropReturnToStay = (day: PlanDay) => {
    const last = day.items.at(-1);
    if (
      last?.type === 'drive' &&
      last.to === lastBase.name &&
      day.items.some((item) => item.type === 'visit')
    )
      day.items.pop();
  };

  if (endSpot) {
    const lastVisitItem = [...lastDay.items]
      .reverse()
      .find((item) => item.type === 'visit');
    const lastStop = lastVisitItem
      ? stops.find((stop) => stop.id === lastVisitItem.placeId)!
      : null;
    const from = lastStop ? spotOf(lastStop) : lastBase;
    const home = move(from, endSpot);
    const ownDay =
      input.requestedDays !== undefined && countMode === 'travel'
        ? reserveDeparture
        : home.minutes > LONG_RETURN_MINUTES;
    legs.push({
      kind: 'return',
      from: lastCluster.name,
      to: end!.name,
      toCluster: null,
      distanceKm: home.km,
      driveMinutes: home.minutes,
      measured: home.measured,
      ownDay,
      towns: legTowns(lastCluster.center, end!, [lastCluster.name, end!.name]),
    });
    if (ownDay) {
      const drive = move(lastBase, endSpot);
      pushDay(
        {
          kind: 'travel',
          clusterIndex: null,
          title: `Departure: travel to ${end!.name}`,
          items: [driveItem('return', lastBase, endSpot, drive, DAY_START)],
          stayCluster: null,
        },
        countMode === 'travel',
      );
    } else {
      dropReturnToStay(lastDay);
      const lastItem = lastDay.items.at(-1);
      const leave = lastItem
        ? lastItem.type === 'drive'
          ? lastItem.arrive
          : lastItem.end
        : DAY_START;
      lastDay.items.push(driveItem('return', from, endSpot, home, leave));
      lastDay.stayCluster = null;
      if (leave + home.minutes > EVENING_LIMIT)
        warnings.push(
          `The drive to ${end!.name} on the last day arrives late in the evening.`,
        );
    }
  } else {
    dropReturnToStay(lastDay);
    lastDay.stayCluster = null;
  }

  // 5. Nights, stays and nearby suggestions.
  const chosen = new Set(places.map((place) => place.id));
  clusters.forEach((cluster) => {
    cluster.nights = schedule.filter(
      (day) => day.stayCluster === cluster.index,
    ).length;
    const stay = ctx[cluster.index].stay;
    if (cluster.nights > 0) {
      const near = hotelsNear(cluster.center, input.hotels);
      // The stay is always among the hotels offered, first if it is not one of the nearest.
      cluster.hotels =
        stay && !near.some((hotel) => hotel.id === stay.hotel.id)
          ? [
              {
                ...stay.hotel,
                distanceKm: round1(distanceKm(cluster.center, stay.hotel)),
              },
              ...near,
            ]
          : near;
    } else {
      cluster.hotels = [];
      cluster.stayHotelId = null;
    }
    cluster.nearby = (input.catalog ?? [])
      .filter((place) => !chosen.has(place.id))
      .map((place) => ({ place, km: estimateKm(cluster.center, place) }))
      .filter(({ km }) => km <= NEARBY_KM)
      .sort((a, b) => a.km - b.km)
      .slice(0, MAX_NEARBY)
      .map(({ place, km }) => ({
        id: place.id,
        name: place.name,
        district: place.district,
        image: place.image,
        km,
      }));
  });

  if (unscheduled.length)
    warnings.push(
      `${plural(unscheduled.length, 'place')} could not be fitted in: ${unscheduled.map((place) => place.name).join(', ')}. Add a day or remove ${unscheduled.length === 1 ? 'it' : 'them'}.`,
    );
  if (counted > MAX_DAYS)
    warnings.push(
      `This trip needs ${plural(counted, 'day')}. Consider splitting it into two trips.`,
    );

  let totalKm = shortHopKm;
  let driveMinutes = 0;
  for (const day of schedule)
    for (const item of day.items)
      if (item.type === 'drive') {
        totalKm += item.km;
        driveMinutes += item.minutes;
      }

  return {
    version: 2,
    start,
    end,
    countMode,
    days: counted,
    totalDays: calendar,
    recommendedDays,
    totalKm: round1(totalKm),
    driveMinutes,
    roadSource: road.source,
    clusters,
    legs,
    schedule,
    unscheduled,
    line: [],
    lineMeasured: false,
    warnings,
  };
};

// The places in the order the traveler reaches them, for drawing the route.
export const routeOrder = (plan: TripPlan) =>
  plan.schedule.flatMap((day) =>
    day.items.flatMap((item) => (item.type === 'visit' ? [item.placeId] : [])),
  );
