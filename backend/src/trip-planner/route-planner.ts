import type { PlannerHotel } from './data/hotels.seed';
import type { Town } from './data/towns';

// Turns an unordered set of places into a day-by-day route: the visiting order, the clusters
// a traveler sleeps in, the towns passed between clusters and the stays near each overnight cluster.
// Distances are straight-line distances scaled by ROAD_FACTOR, so no routing service is needed.

export type Point = { lat: number; lng: number };

export type StartPoint = Point & { name: string };

export type PlannerPlace = Point & {
  id: number;
  name: string;
  district: string | null;
  image: string | null;
  categories: string[];
};

export type PlanHotel = PlannerHotel & { distanceKm: number };

export type PlanCluster = {
  index: number;
  name: string;
  district: string;
  center: Point;
  stops: PlannerPlace[];
  dayFrom: number;
  dayTo: number;
  days: number;
  nights: number;
  hours: number;
  hotels: PlanHotel[];
};

export type PlanTown = Point & { id: string; name: string; district: string };

export type PlanLeg = {
  from: string;
  to: string;
  toCluster: number;
  distanceKm: number;
  driveMinutes: number;
  towns: PlanTown[];
};

export type TripPlan = {
  start: StartPoint;
  days: number;
  recommendedDays: number;
  totalKm: number;
  driveMinutes: number;
  clusters: PlanCluster[];
  legs: PlanLeg[];
  warnings: string[];
};

export const ROAD_FACTOR = 1.35; // roads are about a third longer than the straight line
export const AVERAGE_SPEED_KMH = 38; // typical Sri Lankan intercity driving speed
export const CLUSTER_HOP_KM = 40; // a straight-line hop longer than this starts a new cluster
export const HOURS_PER_PLACE = 2.5;
export const HOURS_PER_DAY = 9;
export const MAX_DAYS = 30;
const HOTEL_RADIUS_KM = 25;
const MAX_HOTELS = 6;
const MIN_HOTELS = 3;
const HOTEL_FALLBACK_KM = 70;
const MAX_TRANSIT_TOWNS = 6;

const toRad = (deg: number) => (deg * Math.PI) / 180;

export const distanceKm = (a: Point, b: Point) => {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};

export const roadKm = (a: Point, b: Point) => distanceKm(a, b) * ROAD_FACTOR;
export const driveMinutes = (km: number) =>
  Math.round((km / AVERAGE_SPEED_KMH) * 60);

const round1 = (value: number) => Math.round(value * 10) / 10;

// Length of the open path start -> points[0] -> ... -> points[n-1].
export const pathLength = (start: Point, points: Point[]) =>
  points.reduce(
    (sum, point, index) =>
      sum + distanceKm(index === 0 ? start : points[index - 1], point),
    0,
  );

// Nearest neighbour from the start, then 2-opt until no reversal shortens the open path.
export const orderPlaces = <T extends Point>(
  start: Point,
  places: T[],
): T[] => {
  const remaining = [...places];
  const route: T[] = [];
  let current: Point = start;
  while (remaining.length) {
    let best = 0;
    for (let i = 1; i < remaining.length; i++) {
      if (
        distanceKm(current, remaining[i]) < distanceKm(current, remaining[best])
      )
        best = i;
    }
    current = remaining.splice(best, 1)[0];
    route.push(current as T);
  }

  // node(-1) is the fixed start; the path end is free.
  const node = (i: number): Point => (i < 0 ? start : route[i]);
  let improved = true;
  for (let pass = 0; improved && pass < 50; pass++) {
    improved = false;
    for (let i = 0; i < route.length - 1; i++) {
      for (let j = i + 1; j < route.length; j++) {
        const before =
          distanceKm(node(i - 1), node(i)) +
          (j + 1 < route.length ? distanceKm(node(j), node(j + 1)) : 0);
        const after =
          distanceKm(node(i - 1), node(j)) +
          (j + 1 < route.length ? distanceKm(node(i), node(j + 1)) : 0);
        if (after < before - 1e-9) {
          route.splice(i, j - i + 1, ...route.slice(i, j + 1).reverse());
          improved = true;
        }
      }
    }
  }
  return route;
};

// Splits the ordered route wherever consecutive places are far apart.
export const splitIntoGroups = <T extends Point>(
  route: T[],
  hopKm = CLUSTER_HOP_KM,
): T[][] => {
  const groups: T[][] = [];
  route.forEach((place, index) => {
    if (index === 0 || distanceKm(route[index - 1], place) > hopKm)
      groups.push([place]);
    else groups[groups.length - 1].push(place);
  });
  return groups;
};

export const centroid = (points: Point[]): Point => ({
  lat: points.reduce((sum, point) => sum + point.lat, 0) / points.length,
  lng: points.reduce((sum, point) => sum + point.lng, 0) / points.length,
});

// Hours a group takes: visits, driving between its places and the drive that reaches it.
const groupHours = (group: Point[], arrivalKm: number) => {
  const insideKm = group
    .slice(1)
    .reduce((sum, point, index) => sum + roadKm(group[index], point), 0);
  return (
    group.length * HOURS_PER_PLACE + (insideKm + arrivalKm) / AVERAGE_SPEED_KMH
  );
};

// Merges neighbouring groups, closest gap first, until there are at most maxGroups.
export const mergeGroups = <T extends Point>(
  groups: T[][],
  maxGroups: number,
): T[][] => {
  const merged = groups.map((group) => [...group]);
  while (merged.length > Math.max(1, maxGroups)) {
    let best = 0;
    for (let i = 1; i < merged.length - 1; i++) {
      const gap = distanceKm(merged[i].at(-1)!, merged[i + 1][0]);
      if (gap < distanceKm(merged[best].at(-1)!, merged[best + 1][0])) best = i;
    }
    merged.splice(best, 2, [...merged[best], ...merged[best + 1]]);
  }
  return merged;
};

// Gives every group at least one day, then hands out the rest to the groups that need them most.
export const allocateDays = (needs: number[], totalDays: number) => {
  const allocation = needs.map(() => 1);
  for (let left = totalDays - needs.length; left > 0; left--) {
    let best = 0;
    for (let i = 1; i < needs.length; i++) {
      if (needs[i] / allocation[i] > needs[best] / allocation[best]) best = i;
    }
    allocation[best] += 1;
  }
  return allocation;
};

const nearestTown = (point: Point, towns: Town[]) =>
  towns
    .filter((town) => town.kind !== 'airport')
    .reduce((best, town) =>
      distanceKm(point, town) < distanceKm(point, best) ? town : best,
    );

// Towns inside a corridor along the straight line a -> b, in the order the traveler reaches them.
export const townsAlong = (a: Point, b: Point, towns: Town[]): PlanTown[] => {
  const length = distanceKm(a, b);
  if (length < 15) return [];
  const corridor = Math.min(18, Math.max(8, length * 0.12));
  const endGap = Math.min(8, length * 0.15);

  // Flat projection is accurate enough across an island this size.
  const kmPerLng = 111.32 * Math.cos(toRad((a.lat + b.lat) / 2));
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

export const planTrip = (
  start: StartPoint,
  places: PlannerPlace[],
  // Omitted for flexible trips: the plan then takes as many days as the places need.
  requestedDays: number | undefined,
  towns: Town[],
  hotels: PlannerHotel[],
): TripPlan => {
  const warnings: string[] = [];
  const route = orderPlaces(start, places);

  let groups = splitIntoGroups(route);
  const arrivalKm = (list: PlannerPlace[][], index: number) =>
    roadKm(index === 0 ? start : list[index - 1].at(-1)!, list[index][0]);
  const needsOf = (list: PlannerPlace[][]) =>
    list.map((group, index) =>
      Math.max(
        1,
        Math.ceil(groupHours(group, arrivalKm(list, index)) / HOURS_PER_DAY),
      ),
    );

  const recommendedDays = needsOf(groups).reduce((sum, need) => sum + need, 0);
  const days = requestedDays ?? Math.min(MAX_DAYS, recommendedDays);
  if (groups.length > days) {
    groups = mergeGroups(groups, days);
    warnings.push(
      `These places spread over more areas than ${days} day${days === 1 ? '' : 's'} allow, so nearby areas were combined.`,
    );
  }
  if (recommendedDays > days) {
    warnings.push(
      `This is a busy plan: about ${recommendedDays} days would give each place enough time.`,
    );
  }

  const allocation = allocateDays(needsOf(groups), days);
  const clusters: PlanCluster[] = [];
  const legs: PlanLeg[] = [];
  const clusterTowns: string[] = [];
  let day = 1;

  groups.forEach((group, index) => {
    const center = centroid(group);
    const town = nearestTown(center, towns);
    const isLast = index === groups.length - 1;
    const clusterDays = allocation[index];
    const nights = isLast ? clusterDays - 1 : clusterDays;

    const from = index === 0 ? start : groups[index - 1].at(-1)!;
    const legKm = roadKm(from, group[0]);
    legs.push({
      from: index === 0 ? start.name : clusters[index - 1].name,
      to: town.name,
      toCluster: index,
      distanceKm: round1(legKm),
      driveMinutes: driveMinutes(legKm),
      // The towns the clusters are named after are the ends of the leg, not stops along it.
      towns: townsAlong(from, group[0], towns).filter(
        (passed) =>
          passed.id !== town.id &&
          (index === 0 || passed.id !== clusterTowns[index - 1]),
      ),
    });
    clusterTowns.push(town.id);

    clusters.push({
      index,
      name: town.name,
      district: town.district,
      center: {
        lat: round1(center.lat * 1000) / 1000,
        lng: round1(center.lng * 1000) / 1000,
      },
      stops: group,
      dayFrom: day,
      dayTo: day + clusterDays - 1,
      days: clusterDays,
      nights,
      hours: round1(groupHours(group, legKm)),
      hotels: nights > 0 ? hotelsNear(center, hotels) : [],
    });
    day += clusterDays;
  });

  // Two clusters can share a nearest town; number them so they stay distinguishable.
  const seen = new Map<string, number>();
  clusters.forEach((cluster) => {
    const count = (seen.get(cluster.name) ?? 0) + 1;
    seen.set(cluster.name, count);
    if (count > 1) cluster.name = `${cluster.name} ${count}`;
  });
  legs.forEach((leg, index) => {
    leg.to = clusters[index].name;
    if (index > 0) leg.from = clusters[index - 1].name;
  });

  const insideKm = clusters.reduce(
    (sum, cluster) =>
      sum +
      cluster.stops
        .slice(1)
        .reduce((km, stop, i) => km + roadKm(cluster.stops[i], stop), 0),
    0,
  );
  const totalKm = round1(
    legs.reduce((sum, leg) => sum + leg.distanceKm, 0) + insideKm,
  );

  return {
    start,
    days,
    recommendedDays,
    totalKm,
    driveMinutes: driveMinutes(totalKm),
    clusters,
    legs,
    warnings,
  };
};
