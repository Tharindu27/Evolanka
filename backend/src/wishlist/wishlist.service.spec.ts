import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ProviderDocumentsService } from '../media/provider-documents.service';
import type { PrismaService } from '../prisma/prisma.service';
import { WishlistService } from './wishlist.service';

const createdAt = new Date('2026-12-01T10:00:00Z');

const setup = () => {
  const prisma = {
    wishlistItem: {
      findMany: jest.fn(),
      create: jest.fn(),
      deleteMany: jest.fn(),
    },
    location: { count: jest.fn() },
    tourGuide: { count: jest.fn() },
    rentalService: { count: jest.fn() },
    guideReview: { groupBy: jest.fn().mockResolvedValue([]) },
    rentalReview: { groupBy: jest.fn().mockResolvedValue([]) },
  };
  const documents = {
    publicUrl: jest.fn((url?: string | null) =>
      url ? `https://cdn/${url}` : null,
    ),
  };
  const service = new WishlistService(
    prisma as unknown as PrismaService,
    documents as unknown as ProviderDocumentsService,
  );
  return { prisma, service };
};

const empty = {
  location: null,
  tourGuide: null,
  rental: null,
  locationId: null,
  tourGuideId: null,
  rentalId: null,
};

describe('WishlistService', () => {
  it('saves a public item for the tourist', async () => {
    const { prisma, service } = setup();
    prisma.tourGuide.count.mockResolvedValue(1);
    prisma.wishlistItem.create.mockResolvedValue({});

    await expect(service.add(4, 'tour-guide', 9)).resolves.toEqual({
      kind: 'tour-guide',
      id: 9,
      saved: true,
    });
    expect(prisma.wishlistItem.create).toHaveBeenCalledWith({
      data: { touristId: 4, kind: 'TOUR_GUIDE', tourGuideId: 9 },
    });
  });

  it('treats saving the same item twice as success', async () => {
    const { prisma, service } = setup();
    prisma.location.count.mockResolvedValue(1);
    prisma.wishlistItem.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(service.add(4, 'location', 3)).resolves.toEqual({
      kind: 'location',
      id: 3,
      saved: true,
    });
  });

  it('refuses items that are not public', async () => {
    const { prisma, service } = setup();
    prisma.rentalService.count.mockResolvedValue(0);

    await expect(service.add(4, 'rental', 5)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.wishlistItem.create).not.toHaveBeenCalled();
  });

  it('removes only the tourist’s own row and rejects unknown kinds', async () => {
    const { prisma, service } = setup();
    prisma.wishlistItem.deleteMany.mockResolvedValue({ count: 1 });

    await expect(service.remove(4, 'rental', 5)).resolves.toEqual({
      kind: 'rental',
      id: 5,
      saved: false,
    });
    expect(prisma.wishlistItem.deleteMany).toHaveBeenCalledWith({
      where: { touristId: 4, rentalId: 5 },
    });
    await expect(service.remove(4, 'hotel', 5)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('lists saved items with ratings and hides ones no longer public', async () => {
    const { prisma, service } = setup();
    prisma.wishlistItem.findMany.mockResolvedValue([
      {
        ...empty,
        createdAt,
        tourGuideId: 9,
        tourGuide: {
          tourGuideId: 9,
          fullName: 'Nimal Silva',
          headline: null,
          yearsExperience: 1,
          primaryRegion: null,
          district: 'Kandy',
          guideLevels: [],
          status: 'ACTIVE',
          documents: [{ url: 'guide.jpg' }],
        },
      },
      {
        ...empty,
        createdAt,
        locationId: 3,
        location: {
          locationId: 3,
          name: 'Sigiriya',
          province: 'Central Province',
          district: 'Matale',
          nearestTown: 'Dambulla',
          categories: ['Heritage'],
          status: 'APPROVED',
          photos: [{ url: 'https://img/sigiriya.jpg' }],
        },
      },
      {
        ...empty,
        createdAt,
        locationId: 8,
        location: {
          locationId: 8,
          name: 'Hidden',
          status: 'PENDING',
          photos: [],
          categories: [],
        },
      },
    ]);
    prisma.guideReview.groupBy.mockResolvedValue([
      { tourGuideId: 9, _avg: { rating: 4.66 }, _count: { _all: 3 } },
    ]);

    const entries = await service.list(4);

    expect(entries.map((entry) => `${entry.kind}:${entry.id}`)).toEqual([
      'tour-guide:9',
      'location:3',
    ]);
    expect(entries[0]).toMatchObject({
      subtitle: '1 year of experience',
      place: 'Kandy',
      image: 'https://cdn/guide.jpg',
      rating: 4.7,
      reviews: 3,
    });
    expect(entries[1]).toMatchObject({
      subtitle: 'Matale, Central Province',
      place: 'Dambulla',
      tag: 'Heritage',
      image: 'https://img/sigiriya.jpg',
    });
    expect(prisma.rentalReview.groupBy).not.toHaveBeenCalled();
  });

  it('returns saved ids grouped by kind', async () => {
    const { prisma, service } = setup();
    prisma.wishlistItem.findMany.mockResolvedValue([
      { locationId: 3, tourGuideId: null, rentalId: null },
      { locationId: null, tourGuideId: null, rentalId: 5 },
    ]);

    await expect(service.ids(4)).resolves.toEqual({
      location: [3],
      'tour-guide': [],
      rental: [5],
    });
  });
});
