import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { estimateTable, type Point } from './road/road-table';
import type { RoadService } from './road/road.service';
import { TripPlannerService } from './trip-planner.service';

const location = (
  locationId: number,
  name: string,
  latitude: number | null,
  longitude: number | null,
) => ({
  locationId,
  name,
  district: 'Kandy',
  categories: [],
  openingDays: 'Open all days · 06:00 AM - 08:00 PM',
  visitMinutes: 90,
  latitude,
  longitude,
  photos: [],
});

type SavedData = {
  name: string;
  touristId?: number;
  plan: { version: number; clusters: unknown[] };
  hotelChoices: Record<string, string>;
};

const row = (overrides: Record<string, unknown> = {}) => ({
  itineraryId: 7,
  touristId: 1,
  name: 'Hill country',
  days: 3,
  startDate: null,
  startName: 'Colombo',
  startLat: 6.9271,
  startLng: 79.8612,
  locationIds: [1, 2],
  hotelChoices: {},
  endName: null,
  endLat: null,
  endLng: null,
  countMode: 'travel',
  plan: { version: 2, clusters: [] },
  createdAt: new Date('2026-12-01T00:00:00Z'),
  updatedAt: new Date('2026-12-01T00:00:00Z'),
  ...overrides,
});

const setup = (
  locations = [
    location(1, 'Temple of the Tooth', 7.2936, 80.6413),
    location(2, 'Nine Arches', 6.8768, 81.0608),
  ],
) => {
  type Where = { latitude?: unknown; locationId?: { in: number[] } };
  const prisma = {
    location: {
      // The catalog query asks only for places with a map position; the follow-up asks by id.
      findMany: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(
          locations.filter((entry) =>
            where.latitude
              ? entry.latitude !== null && entry.longitude !== null
              : (where.locationId?.in.includes(entry.locationId) ?? true),
          ),
        ),
      ),
    },
    itinerary: {
      create: jest.fn((args: { data: SavedData }) =>
        Promise.resolve(row(args.data)),
      ),
      update: jest.fn((args: { data: SavedData }) =>
        Promise.resolve(row(args.data)),
      ),
      findUnique: jest.fn().mockResolvedValue(row()),
      findMany: jest.fn().mockResolvedValue([row()]),
      delete: jest.fn().mockResolvedValue(row()),
    },
  };
  const roads = {
    table: jest.fn((points: Point[]) => Promise.resolve(estimateTable(points))),
    line: jest.fn((points: Point[]) =>
      Promise.resolve({
        line: points.map((point) => [point.lat, point.lng]),
        measured: false,
      }),
    ),
  };
  return {
    prisma,
    roads,
    service: new TripPlannerService(
      prisma as unknown as PrismaService,
      roads as unknown as RoadService,
    ),
  };
};

const input = {
  name: '  Hill country  ',
  days: 3,
  start: { name: 'Colombo', lat: 6.9271, lng: 79.8612 },
  locationIds: [1, 2],
};

describe('TripPlannerService', () => {
  it('rejects places that are missing or not approved', async () => {
    const { service } = setup([
      location(1, 'Temple of the Tooth', 7.29, 80.64),
    ]);
    await expect(service.optimize(input)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects places without a map position', async () => {
    const { service } = setup([
      location(1, 'A', 7.29, 80.64),
      location(2, 'No pin', null, null),
    ]);
    await expect(service.optimize(input)).rejects.toThrow(
      'No pin has no map position',
    );
  });

  it('saves the computed plan and keeps only stays offered for that cluster', async () => {
    const { prisma, service } = setup();
    const plan = await service.optimize(input);
    const overnight = plan.clusters.find((cluster) => cluster.hotels.length)!;
    const valid = overnight.hotels[0].id;

    await service.create(1, {
      ...input,
      hotelChoices: { [overnight.index]: valid, 99: valid },
    });
    await service.create(1, {
      ...input,
      hotelChoices: { [overnight.index]: 'made-up' },
    });

    const [first, second] = prisma.itinerary.create.mock.calls.map(
      (call) => call[0].data,
    );
    expect(first.name).toBe('Hill country');
    expect(first.touristId).toBe(1);
    expect(first.plan.clusters.length).toBe(plan.clusters.length);
    expect(first.hotelChoices).toEqual({ [overnight.index]: valid });
    expect(second.hotelChoices).toEqual({});
  });

  it("never returns or changes another tourist's itinerary", async () => {
    const { prisma, service } = setup();
    prisma.itinerary.findUnique.mockResolvedValue(row({ touristId: 2 }));
    await expect(service.get(1, 7)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.update(1, 7, input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.remove(1, 7)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.itinerary.update).not.toHaveBeenCalled();
    expect(prisma.itinerary.delete).not.toHaveBeenCalled();
  });

  it('rebuilds an itinerary saved by the old planner once, when it is opened', async () => {
    const { prisma, service } = setup();
    prisma.itinerary.findUnique.mockResolvedValue(
      row({ plan: { clusters: [] } }),
    );
    const view = await service.get(1, 7);
    expect(prisma.itinerary.update).toHaveBeenCalledTimes(1);
    expect(view.plan.version).toBe(2);
  });

  it('routes a trip with an end point and a day-count mode', async () => {
    const { service } = setup();
    const plan = await service.optimize({
      ...input,
      end: { name: 'BIA', lat: 7.1808, lng: 79.8841 },
      countMode: 'destination',
    });
    expect(plan.end?.name).toBe('BIA');
    expect(plan.countMode).toBe('destination');
    expect(plan.line.length).toBeGreaterThanOrEqual(2);
  });

  it('finds places along the road through picked towns', async () => {
    const { service } = setup();
    const route = await service.townRoute({
      townIds: ['ella', 'kandy'],
      start: input.start,
    });
    expect(route.towns.map((town) => town.id)).toEqual(['kandy', 'ella']);
    expect(route.places.map((entry) => entry.id)).toEqual([1, 2]);
  });
});
