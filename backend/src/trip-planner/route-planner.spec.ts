import { HOTEL_SEED } from './data/hotels.seed';
import { TOWNS } from './data/towns';
import { parseOpeningHours } from './opening-hours';
import { estimateTable, type Point } from './road/road-table';
import {
  allocateDays,
  DAY_END,
  DAY_START,
  distanceKm,
  mergeGroups,
  orderNodes,
  planTrip,
  splitIntoGroups,
  townsAlong,
  type PlanInput,
  type PlannerPlace,
  type StartPoint,
  type TripPlan,
} from './route-planner';

const place = (
  id: number,
  name: string,
  lat: number,
  lng: number,
  openingDays: string | null = 'Open all days · 08:00 AM - 06:00 PM',
  visitMinutes = 90,
): PlannerPlace => ({
  id,
  name,
  lat,
  lng,
  district: null,
  image: null,
  categories: [],
  visitMinutes,
  hours: parseOpeningHours(openingDays, []),
});

const colombo: StartPoint = { name: 'Colombo', lat: 6.9271, lng: 79.8612 };
const airport: StartPoint = { name: 'BIA', lat: 7.1808, lng: 79.8841 };

// Real attractions, deliberately given out of order.
const sigiriya = place(
  1,
  'Sigiriya Rock',
  7.957,
  80.7603,
  'Open all days · 07:00 AM - 05:30 PM',
  180,
);
const galleFort = place(
  2,
  'Galle Fort',
  6.0262,
  80.217,
  'Open all days · Open 24 hours',
  150,
);
const templeOfTooth = place(
  3,
  'Temple of the Tooth',
  7.2936,
  80.6413,
  'Open all days · 05:30 AM - 08:00 PM',
);
const nineArches = place(
  4,
  'Nine Arches Bridge',
  6.8768,
  81.0608,
  'Open all days · Open 24 hours',
  60,
);
const dambullaCave = place(
  5,
  'Dambulla Cave Temple',
  7.8567,
  80.6492,
  'Open all days · 07:00 AM - 07:00 PM',
);
const peradeniya = place(
  6,
  'Peradeniya Gardens',
  7.2684,
  80.5966,
  'Open all days · 07:30 AM - 05:00 PM',
  120,
);
const unawatuna = place(7, 'Unawatuna Beach', 6.0096, 80.2496, null, 150);
const littleAdams = place(
  8,
  "Little Adam's Peak",
  6.8679,
  81.0603,
  'Open all days · Open 24 hours',
  120,
);

const all = [
  sigiriya,
  galleFort,
  templeOfTooth,
  nineArches,
  dambullaCave,
  peradeniya,
  unawatuna,
  littleAdams,
];

const plan = (
  overrides: Partial<PlanInput> & { places: PlannerPlace[] },
): TripPlan => {
  const start = overrides.start ?? colombo;
  const end = overrides.end === undefined ? null : overrides.end;
  const points: Point[] = [
    start,
    ...overrides.places,
    ...(end ? [end] : []),
    ...(overrides.preferredStays ?? []),
  ];
  return planTrip({
    start,
    end,
    countMode: 'travel',
    road: estimateTable(points),
    towns: TOWNS,
    hotels: HOTEL_SEED,
    ...overrides,
  });
};

const visits = (trip: TripPlan) =>
  trip.schedule.flatMap((day) =>
    day.items.flatMap((item) =>
      item.type === 'visit' ? [{ ...item, day }] : [],
    ),
  );

describe('distanceKm', () => {
  it('measures Colombo to Kandy at about 94 km in a straight line', () => {
    const km = distanceKm(colombo, { lat: 7.2906, lng: 80.6337 });
    expect(km).toBeGreaterThan(90);
    expect(km).toBeLessThan(98);
  });
});

describe('orderNodes', () => {
  const points: Point[] = [colombo, ...all];
  const cost = (a: number, b: number) => distanceKm(points[a], points[b]);
  const length = (route: number[]) =>
    route.reduce(
      (sum, node, index) => sum + cost(index ? route[index - 1] : 0, node),
      0,
    );

  it('keeps every place exactly once', () => {
    expect([...orderNodes(all.length, cost)].sort()).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ]);
  });

  it('is no longer than visiting the places in the given order', () => {
    expect(length(orderNodes(all.length, cost))).toBeLessThanOrEqual(
      length([1, 2, 3, 4, 5, 6, 7, 8]) + 1e-9,
    );
  });

  it('puts nearby places next to each other', () => {
    const route = orderNodes(all.length, cost);
    const gap = (a: number, b: number) =>
      Math.abs(route.indexOf(a) - route.indexOf(b));
    expect(gap(2, 7)).toBe(1); // Galle Fort, Unawatuna
    expect(gap(4, 8)).toBe(1); // Nine Arches, Little Adam's Peak
  });

  it('takes the end point into account when there is one', () => {
    const withEnd: Point[] = [colombo, ...all, colombo];
    const endCost = (a: number, b: number) =>
      distanceKm(withEnd[a], withEnd[b]);
    const loop = (route: number[]) =>
      route.reduce(
        (sum, node, index) => sum + endCost(index ? route[index - 1] : 0, node),
        0,
      ) + endCost(route.at(-1)!, all.length + 1);
    const route = orderNodes(all.length, endCost, all.length + 1);
    expect([...route].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(loop(route)).toBeLessThanOrEqual(
      loop([1, 2, 3, 4, 5, 6, 7, 8]) + 1e-9,
    );
  });
});

describe('splitIntoGroups, mergeGroups and allocateDays', () => {
  const gap = (a: PlannerPlace, b: PlannerPlace) => distanceKm(a, b) * 1.35;
  const route = [
    galleFort,
    unawatuna,
    templeOfTooth,
    peradeniya,
    dambullaCave,
    sigiriya,
  ];

  it('splits a route into its regions', () => {
    expect(
      splitIntoGroups(route, gap).map((group) => group.map((stop) => stop.id)),
    ).toEqual([
      [2, 7],
      [3, 6],
      [5, 1],
    ]);
  });

  it('merges the closest neighbours first until the limit is met', () => {
    const merged = mergeGroups(splitIntoGroups(route, gap), 2, gap);
    expect(merged.map((group) => group.map((stop) => stop.id))).toEqual([
      [2, 7],
      [3, 6, 5, 1],
    ]);
  });

  it('gives each group a day and the extra to the neediest', () => {
    expect(allocateDays([1, 3, 1], 5)).toEqual([1, 3, 1]);
    expect(allocateDays([2, 2], 3).reduce((a, b) => a + b)).toBe(3);
  });
});

describe('townsAlong', () => {
  it('lists towns between Colombo and Kandy in driving order', () => {
    const names = townsAlong(colombo, { lat: 7.2906, lng: 80.6337 }, TOWNS).map(
      (town) => town.name,
    );
    expect(names.length).toBeGreaterThan(0);
    expect(names).not.toContain('Colombo');
  });
});

describe('planTrip', () => {
  it('uses exactly the requested days, numbered without gaps', () => {
    const trip = plan({ places: all, requestedDays: 7, end: airport });
    expect(trip.days).toBe(7);
    expect(trip.schedule.map((day) => day.number)).toEqual([
      1, 2, 3, 4, 5, 6, 7,
    ]);
  });

  it('schedules every visit inside opening hours and the sightseeing day', () => {
    const trip = plan({ places: all, requestedDays: 8 });
    for (const visit of visits(trip)) {
      const stop = all.find((entry) => entry.id === visit.placeId)!;
      expect(visit.start).toBeGreaterThanOrEqual(visit.arrive);
      expect(visit.end).toBeLessThanOrEqual(DAY_END);
      if (!stop.hours.allDay) {
        expect(visit.start).toBeGreaterThanOrEqual(stop.hours.open);
        expect(visit.end).toBeLessThanOrEqual(stop.hours.close);
      }
    }
  });

  it('keeps each day in time order, starting no earlier than the day starts', () => {
    const trip = plan({ places: all });
    for (const day of trip.schedule) {
      let clock = DAY_START;
      for (const item of day.items) {
        const from = item.type === 'drive' ? item.depart : item.start;
        const to = item.type === 'drive' ? item.arrive : item.end;
        expect(from).toBeGreaterThanOrEqual(clock);
        clock = to;
      }
    }
  });

  it('waits for a place that opens later in the day', () => {
    const lateOpener = place(
      9,
      'Evening Market',
      7.29,
      80.635,
      'Open all days · 03:00 PM - 09:00 PM',
      60,
    );
    const trip = plan({ places: [templeOfTooth, lateOpener] });
    const market = visits(trip).find((visit) => visit.placeId === 9)!;
    expect(market.start).toBeGreaterThanOrEqual(15 * 60);
  });

  it('never schedules a place on its weekly closing day', () => {
    // 2027-01-04 is a Monday.
    const closedMonday = place(
      10,
      'Museum',
      7.29,
      80.636,
      'Tue, Wed, Thu, Fri, Sat, Sun · 09:00 AM - 05:00 PM',
      60,
    );
    const trip = plan({
      places: [closedMonday, templeOfTooth],
      start: { name: 'Kandy', lat: 7.2906, lng: 80.6337 },
      startDate: '2027-01-04',
    });
    const museum = visits(trip).find((visit) => visit.placeId === 10)!;
    expect(museum.day.index).toBeGreaterThan(1);
  });

  it('picks the number of days itself for a flexible trip and fits every place', () => {
    const trip = plan({ places: all });
    expect(trip.days).toBeGreaterThanOrEqual(4);
    expect(trip.unscheduled).toEqual([]);
    expect(new Set(visits(trip).map((visit) => visit.placeId)).size).toBe(
      all.length,
    );
  });

  it('lists the places that do not fit when there are too few days', () => {
    const trip = plan({ places: all, requestedDays: 2 });
    expect(trip.days).toBe(2);
    expect(trip.unscheduled.length).toBeGreaterThan(0);
    expect(trip.warnings.join(' ')).toMatch(/could not be fitted in/);
  });

  it('does not count long arrival drives in destination-only mode', () => {
    const trip = plan({
      places: [sigiriya, dambullaCave],
      countMode: 'destination',
      end: airport,
    });
    expect(trip.schedule[0].kind).toBe('travel');
    expect(trip.schedule[0].number).toBeNull();
    expect(trip.totalDays).toBeGreaterThan(trip.days);
    expect(trip.legs[0].ownDay).toBe(true);
  });

  it('counts the same drives in travel mode', () => {
    const trip = plan({
      places: [sigiriya, dambullaCave],
      countMode: 'travel',
      end: airport,
    });
    expect(trip.schedule.every((day) => day.number !== null)).toBe(true);
    expect(trip.totalDays).toBe(trip.days);
  });

  it('ends the trip at the end point', () => {
    const trip = plan({ places: [templeOfTooth], end: airport });
    const lastDrive = trip.schedule
      .at(-1)!
      .items.filter((item) => item.type === 'drive')
      .at(-1)!;
    expect(lastDrive.type === 'drive' && lastDrive.to).toBe('BIA');
    expect(trip.legs.at(-1)!.kind).toBe('return');
  });

  it('suggests stays only where the traveler sleeps', () => {
    const trip = plan({ places: all, requestedDays: 7, end: airport });
    for (const cluster of trip.clusters) {
      expect(cluster.hotels.length > 0).toBe(cluster.nights > 0);
      const distances = cluster.hotels.map((hotel) => hotel.distanceKm);
      expect(distances).toEqual([...distances].sort((a, b) => a - b));
    }
  });

  it('combines areas and warns when there are fewer days than areas', () => {
    const trip = plan({ places: all, requestedDays: 2 });
    expect(trip.clusters.length).toBeLessThanOrEqual(2);
    expect(trip.warnings.join(' ')).toMatch(/combined/);
  });

  it('suggests nearby places that are not in the trip', () => {
    const trip = plan({ places: [templeOfTooth], catalog: all });
    expect(trip.clusters[0].nearby.map((entry) => entry.id)).toContain(6);
    expect(trip.clusters[0].nearby.map((entry) => entry.id)).not.toContain(3);
  });

  it('starts and ends each day at the hotel the traveler chose', () => {
    const kandyPlaces = [templeOfTooth, peradeniya];
    const first = plan({ places: kandyPlaces, requestedDays: 2, end: airport });
    const other = first.clusters[0].hotels.find(
      (hotel) => hotel.id !== first.clusters[0].stayHotelId,
    )!;
    const trip = plan({
      places: kandyPlaces,
      requestedDays: 2,
      end: airport,
      preferredStays: [other],
    });
    expect(trip.clusters[0].stayHotelId).toBe(other.id);
    const drives = trip.schedule.flatMap((day) =>
      day.items.filter((item) => item.type === 'drive'),
    );
    expect(
      drives.some(
        (item) =>
          item.type === 'drive' &&
          (item.to === other.name || item.from === other.name),
      ),
    ).toBe(true);
  });

  it('suggests the nearest hotel as the stay before one is chosen', () => {
    const trip = plan({
      places: [templeOfTooth, peradeniya],
      requestedDays: 2,
      end: airport,
    });
    expect(trip.clusters[0].stayHotelId).toBe(trip.clusters[0].hotels[0].id);
  });

  it('never gets longer when a place is skipped and the stays are kept', () => {
    // As the service does: plan once, then again with the suggested hotels as real stays.
    const first = plan({ places: all, requestedDays: 8, end: airport });
    const stays = first.clusters.flatMap((cluster) =>
      HOTEL_SEED.filter((hotel) => hotel.id === cluster.stayHotelId),
    );
    const full = plan({
      places: all,
      requestedDays: 8,
      end: airport,
      preferredStays: stays,
    });
    for (const skipped of all) {
      const trip = plan({
        places: all.filter((place) => place !== skipped),
        requestedDays: 8,
        end: airport,
        preferredStays: stays,
      });
      expect(trip.totalKm).toBeLessThanOrEqual(full.totalKm + 0.5);
    }
  });

  it('does not leave a lone place for its own round trip after a skip', () => {
    const triangle = [
      place(
        31,
        'Temple of the Tooth',
        7.2936,
        80.6413,
        'Open all days · 05:30 AM - 08:00 PM',
      ),
      place(
        32,
        'Peradeniya',
        7.2684,
        80.5966,
        'Open all days · 07:30 AM - 05:00 PM',
        120,
      ),
      place(
        33,
        'Dambulla',
        7.8567,
        80.6492,
        'Open all days · 07:00 AM - 07:00 PM',
      ),
      place(
        34,
        'Sigiriya',
        7.957,
        80.7603,
        'Open all days · 07:00 AM - 05:30 PM',
        180,
      ),
      place(
        35,
        'Minneriya',
        8.0367,
        80.9,
        'Open all days · 06:00 AM - 06:00 PM',
        180,
      ),
      place(
        36,
        'Polonnaruwa',
        7.966,
        81.005,
        'Open all days · 07:00 AM - 06:00 PM',
        210,
      ),
    ];
    const first = plan({ places: triangle, end: airport });
    const stays = first.clusters.flatMap((cluster) =>
      HOTEL_SEED.filter((hotel) => hotel.id === cluster.stayHotelId),
    );
    const full = plan({
      places: triangle,
      end: airport,
      preferredStays: stays,
    });
    for (const skipped of triangle) {
      const trip = plan({
        places: triangle.filter((item) => item !== skipped),
        end: airport,
        preferredStays: stays,
      });
      expect(trip.totalKm).toBeLessThanOrEqual(full.totalKm + 0.5);
    }
  });

  it('handles a one-day, one-place trip', () => {
    const trip = plan({ places: [templeOfTooth], requestedDays: 1 });
    expect(trip.days).toBe(1);
    expect(trip.clusters).toHaveLength(1);
    expect(trip.clusters[0].nights).toBe(0);
  });
});
