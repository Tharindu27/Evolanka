import { HOTEL_SEED } from './data/hotels.seed';
import { TOWNS, findTown } from './data/towns';
import {
  allocateDays,
  distanceKm,
  mergeGroups,
  orderPlaces,
  pathLength,
  planTrip,
  splitIntoGroups,
  townsAlong,
  type PlannerPlace,
} from './route-planner';

const place = (
  id: number,
  name: string,
  lat: number,
  lng: number,
): PlannerPlace => ({
  id,
  name,
  lat,
  lng,
  district: null,
  image: null,
  categories: [],
});

const colombo = { name: 'Colombo', lat: 6.9271, lng: 79.8612 };

// Real attractions, deliberately given out of order.
const sigiriya = place(1, 'Sigiriya Rock', 7.957, 80.7603);
const galleFort = place(2, 'Galle Fort', 6.0262, 80.217);
const templeOfTooth = place(3, 'Temple of the Tooth', 7.2936, 80.6413);
const ninearches = place(4, 'Nine Arches Bridge', 6.8768, 81.0608);
const dambullaCave = place(5, 'Dambulla Cave Temple', 7.8567, 80.6492);
const peradeniya = place(6, 'Peradeniya Gardens', 7.2684, 80.5966);
const unawatuna = place(7, 'Unawatuna Beach', 6.0096, 80.2496);
const littleAdams = place(8, "Little Adam's Peak", 6.8679, 81.0603);

const all = [
  sigiriya,
  galleFort,
  templeOfTooth,
  ninearches,
  dambullaCave,
  peradeniya,
  unawatuna,
  littleAdams,
];

describe('distanceKm', () => {
  it('measures Colombo to Kandy at about 94 km in a straight line', () => {
    expect(
      distanceKm(findTown('colombo')!, findTown('kandy')!),
    ).toBeGreaterThan(85);
    expect(distanceKm(findTown('colombo')!, findTown('kandy')!)).toBeLessThan(
      100,
    );
  });
});

describe('orderPlaces', () => {
  it('keeps every place exactly once', () => {
    const route = orderPlaces(colombo, all);
    expect(route.map((p) => p.id).sort()).toEqual(all.map((p) => p.id).sort());
  });

  it('is no longer than visiting the places in the given order', () => {
    expect(pathLength(colombo, orderPlaces(colombo, all))).toBeLessThanOrEqual(
      pathLength(colombo, all),
    );
  });

  it('puts nearby places next to each other', () => {
    const ids = orderPlaces(colombo, all).map((p) => p.id);
    const adjacent = (a: number, b: number) =>
      Math.abs(ids.indexOf(a) - ids.indexOf(b)) === 1;
    expect(adjacent(galleFort.id, unawatuna.id)).toBe(true);
    expect(adjacent(sigiriya.id, dambullaCave.id)).toBe(true);
    expect(adjacent(ninearches.id, littleAdams.id)).toBe(true);
  });
});

describe('splitIntoGroups and mergeGroups', () => {
  it('splits the route into the four regions', () => {
    const groups = splitIntoGroups(orderPlaces(colombo, all));
    expect(groups).toHaveLength(4);
  });

  it('merges the closest neighbours first until the limit is met', () => {
    const groups = splitIntoGroups(orderPlaces(colombo, all));
    const merged = mergeGroups(groups, 2);
    expect(merged).toHaveLength(2);
    expect(merged.flat()).toHaveLength(all.length);
  });
});

describe('allocateDays', () => {
  it('gives each group a day and the extra to the neediest', () => {
    expect(allocateDays([1, 3, 1], 5)).toEqual([1, 3, 1]);
    expect(allocateDays([2, 2], 6).reduce((a, b) => a + b)).toBe(6);
  });
});

describe('townsAlong', () => {
  it('lists towns between Colombo and Kandy in driving order', () => {
    const towns = townsAlong(
      findTown('colombo')!,
      findTown('kandy')!,
      TOWNS,
    ).map((t) => t.name);
    expect(towns).toEqual(expect.arrayContaining(['Kegalle']));
    expect(towns.indexOf('Kadawatha')).toBeLessThan(towns.indexOf('Kegalle'));
    expect(towns).not.toContain('Colombo');
    expect(towns).not.toContain('Kandy');
  });

  it('returns nothing for a short hop', () => {
    expect(
      townsAlong(findTown('kandy')!, findTown('peradeniya')!, TOWNS),
    ).toEqual([]);
  });
});

describe('planTrip', () => {
  const plan = planTrip(colombo, all, 8, TOWNS, HOTEL_SEED);

  it('uses exactly the requested days, numbered without gaps', () => {
    expect(plan.clusters.reduce((sum, c) => sum + c.days, 0)).toBe(8);
    plan.clusters.forEach((cluster, i) => {
      expect(cluster.dayFrom).toBe(
        i === 0 ? 1 : plan.clusters[i - 1].dayTo + 1,
      );
    });
    expect(plan.clusters.at(-1)!.dayTo).toBe(8);
  });

  it('has one leg into every cluster, the first from the start', () => {
    expect(plan.legs).toHaveLength(plan.clusters.length);
    expect(plan.legs[0].from).toBe('Colombo');
  });

  it('suggests stays only where the traveler sleeps, nearest first', () => {
    plan.clusters.forEach((cluster) => {
      if (cluster.nights === 0) expect(cluster.hotels).toEqual([]);
      else {
        expect(cluster.hotels.length).toBeGreaterThan(0);
        const distances = cluster.hotels.map((h) => h.distanceKm);
        expect(distances).toEqual([...distances].sort((a, b) => a - b));
      }
    });
    expect(plan.clusters.at(-1)!.nights).toBe(plan.clusters.at(-1)!.days - 1);
  });

  it('combines areas and warns when there are fewer days than areas', () => {
    const short = planTrip(colombo, all, 2, TOWNS, HOTEL_SEED);
    expect(short.clusters).toHaveLength(2);
    expect(short.warnings.length).toBeGreaterThan(0);
    expect(short.clusters.flatMap((c) => c.stops)).toHaveLength(all.length);
  });

  it('picks the number of days itself for a flexible trip', () => {
    const flexible = planTrip(colombo, all, undefined, TOWNS, HOTEL_SEED);
    expect(flexible.days).toBe(flexible.recommendedDays);
    expect(flexible.warnings).toEqual([]);
    expect(flexible.clusters.reduce((sum, c) => sum + c.days, 0)).toBe(
      flexible.days,
    );
  });

  it('handles a one-day, one-place trip', () => {
    const day = planTrip(colombo, [templeOfTooth], 1, TOWNS, HOTEL_SEED);
    expect(day.clusters).toHaveLength(1);
    expect(day.clusters[0].nights).toBe(0);
    expect(day.clusters[0].hotels).toEqual([]);
  });
});
