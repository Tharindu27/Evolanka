import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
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
  latitude,
  longitude,
  photos: [],
});

type SavedData = {
  name: string;
  touristId?: number;
  plan: { clusters: unknown[] };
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
  plan: { clusters: [] },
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
  const prisma = {
    location: { findMany: jest.fn().mockResolvedValue(locations) },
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
  return {
    prisma,
    service: new TripPlannerService(prisma as unknown as PrismaService),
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
});
