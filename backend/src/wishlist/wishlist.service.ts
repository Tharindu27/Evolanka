import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LocationStatus,
  Prisma,
  RentalServiceStatus,
  TourGuideStatus,
  WishlistKind,
} from '@prisma/client';
import { ProviderDocumentsService } from '../media/provider-documents.service';
import { PrismaService } from '../prisma/prisma.service';
import { WISHLIST_KINDS, type WishlistKindParam } from './dto/wishlist.dto';

const KIND: Record<WishlistKindParam, WishlistKind> = {
  location: WishlistKind.LOCATION,
  'tour-guide': WishlistKind.TOUR_GUIDE,
  rental: WishlistKind.RENTAL,
};

const TARGET_FIELD = {
  location: 'locationId',
  'tour-guide': 'tourGuideId',
  rental: 'rentalId',
} as const satisfies Record<
  WishlistKindParam,
  keyof Prisma.WishlistItemUncheckedCreateInput
>;

export type WishlistEntry = {
  kind: WishlistKindParam;
  id: number;
  name: string;
  subtitle: string;
  place: string;
  tag: string;
  image: string | null;
  rating: number;
  reviews: number;
  savedAt: Date;
};

export type WishlistIds = Record<WishlistKindParam, number[]>;

type Ratings = Map<number, { rating: number; reviews: number }>;

const average = (
  rows: { key: number; avg: number | null; count: number }[],
): Ratings =>
  new Map(
    rows.map((row) => [
      row.key,
      { rating: Math.round((row.avg ?? 0) * 10) / 10, reviews: row.count },
    ]),
  );

const joinParts = (...parts: (string | null | undefined)[]) =>
  parts
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(', ');

// Only what the public listings show: a saved item whose target is no longer public stays saved but is hidden.
const LIST_INCLUDE = {
  location: {
    select: {
      locationId: true,
      name: true,
      province: true,
      district: true,
      nearestTown: true,
      categories: true,
      status: true,
      photos: {
        orderBy: [{ isCover: 'desc' }, { position: 'asc' }],
        take: 1,
        select: { url: true },
      },
    },
  },
  tourGuide: {
    select: {
      tourGuideId: true,
      fullName: true,
      headline: true,
      yearsExperience: true,
      primaryRegion: true,
      district: true,
      guideLevels: true,
      status: true,
      documents: { where: { type: 'photo' }, select: { url: true } },
    },
  },
  rental: {
    select: {
      rentalId: true,
      companyName: true,
      city: true,
      district: true,
      province: true,
      sltdaRegNumber: true,
      status: true,
      documents: { where: { type: 'logo' }, select: { url: true } },
    },
  },
} satisfies Prisma.WishlistItemInclude;

type ListRow = Prisma.WishlistItemGetPayload<{ include: typeof LIST_INCLUDE }>;

@Injectable()
export class WishlistService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly documents: ProviderDocumentsService,
  ) {}

  async list(touristId: number): Promise<WishlistEntry[]> {
    const rows = await this.prisma.wishlistItem.findMany({
      where: { touristId },
      include: LIST_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });

    const guideIds = rows.flatMap((row) =>
      row.tourGuideId ? [row.tourGuideId] : [],
    );
    const rentalIds = rows.flatMap((row) =>
      row.rentalId ? [row.rentalId] : [],
    );
    const [guideRatings, rentalRatings] = await Promise.all([
      this.guideRatings(guideIds),
      this.rentalRatings(rentalIds),
    ]);

    return rows.flatMap((row) => {
      const entry = this.toEntry(row, guideRatings, rentalRatings);
      return entry ? [entry] : [];
    });
  }

  // Just the saved ids of each kind, so listing pages can mark what is already saved.
  async ids(touristId: number): Promise<WishlistIds> {
    const rows = await this.prisma.wishlistItem.findMany({
      where: { touristId },
      select: { locationId: true, tourGuideId: true, rentalId: true },
    });
    const pick = (field: 'locationId' | 'tourGuideId' | 'rentalId') =>
      rows.flatMap((row) => (row[field] ? [row[field]] : []));
    return {
      location: pick('locationId'),
      'tour-guide': pick('tourGuideId'),
      rental: pick('rentalId'),
    };
  }

  async add(touristId: number, kind: WishlistKindParam, id: number) {
    await this.assertPublic(kind, id);
    const field = TARGET_FIELD[kind];
    try {
      await this.prisma.wishlistItem.create({
        data: { touristId, kind: KIND[kind], [field]: id },
      });
    } catch (error) {
      // Saving twice is not an error: the item is simply already on the list.
      if (!(
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ))
        throw error;
    }
    return { kind, id, saved: true };
  }

  async remove(touristId: number, kind: string, id: number) {
    const known = this.parseKind(kind);
    await this.prisma.wishlistItem.deleteMany({
      where: { touristId, [TARGET_FIELD[known]]: id },
    });
    return { kind: known, id, saved: false };
  }

  parseKind(kind: string): WishlistKindParam {
    if (!(WISHLIST_KINDS as readonly string[]).includes(kind)) {
      throw new BadRequestException(
        `kind must be one of: ${WISHLIST_KINDS.join(', ')}`,
      );
    }
    return kind as WishlistKindParam;
  }

  private async assertPublic(kind: WishlistKindParam, id: number) {
    const found =
      kind === 'location'
        ? await this.prisma.location.count({
            where: { locationId: id, status: LocationStatus.APPROVED },
          })
        : kind === 'tour-guide'
          ? await this.prisma.tourGuide.count({
              where: { tourGuideId: id, status: TourGuideStatus.ACTIVE },
            })
          : await this.prisma.rentalService.count({
              where: { rentalId: id, status: RentalServiceStatus.ACTIVE },
            });
    if (!found) {
      const label = {
        location: 'Location',
        'tour-guide': 'Tour guide',
        rental: 'Rental service',
      }[kind];
      throw new NotFoundException(`${label} not found`);
    }
  }

  private toEntry(
    row: ListRow,
    guideRatings: Ratings,
    rentalRatings: Ratings,
  ): WishlistEntry | null {
    const savedAt = row.createdAt;
    const { location, tourGuide, rental } = row;

    if (location && location.status === LocationStatus.APPROVED) {
      return {
        kind: 'location',
        id: location.locationId,
        name: location.name,
        subtitle:
          joinParts(location.district, location.province) || 'Sri Lanka',
        place: location.nearestTown ?? location.district ?? 'Sri Lanka',
        tag: location.categories[0] ?? 'Destination',
        image: location.photos[0]?.url ?? null,
        rating: 0,
        reviews: 0,
        savedAt,
      };
    }

    if (tourGuide && tourGuide.status === TourGuideStatus.ACTIVE) {
      const years = tourGuide.yearsExperience;
      const summary = guideRatings.get(tourGuide.tourGuideId);
      return {
        kind: 'tour-guide',
        id: tourGuide.tourGuideId,
        name: tourGuide.fullName,
        subtitle:
          tourGuide.headline?.trim() ||
          `${years} ${years === 1 ? 'year' : 'years'} of experience`,
        place: tourGuide.primaryRegion ?? tourGuide.district,
        tag: tourGuide.guideLevels[0] ?? 'Tour guide',
        image: this.documents.publicUrl(tourGuide.documents[0]?.url),
        rating: summary?.rating ?? 0,
        reviews: summary?.reviews ?? 0,
        savedAt,
      };
    }

    if (rental && rental.status === RentalServiceStatus.ACTIVE) {
      const summary = rentalRatings.get(rental.rentalId);
      return {
        kind: 'rental',
        id: rental.rentalId,
        name: rental.companyName,
        subtitle: joinParts(
          rental.city,
          rental.district,
          rental.province && !/province$/i.test(rental.province)
            ? `${rental.province} Province`
            : rental.province,
        ),
        place: rental.city,
        tag: rental.sltdaRegNumber ? 'SLTDA registered' : 'Vehicle rental',
        image: this.documents.publicUrl(rental.documents[0]?.url),
        rating: summary?.rating ?? 0,
        reviews: summary?.reviews ?? 0,
        savedAt,
      };
    }

    return null;
  }

  private async guideRatings(ids: number[]): Promise<Ratings> {
    if (ids.length === 0) return new Map();
    const rows = await this.prisma.guideReview.groupBy({
      by: ['tourGuideId'],
      where: { tourGuideId: { in: ids } },
      _avg: { rating: true },
      _count: { _all: true },
    });
    return average(
      rows.map((row) => ({
        key: row.tourGuideId,
        avg: row._avg.rating,
        count: row._count._all,
      })),
    );
  }

  private async rentalRatings(ids: number[]): Promise<Ratings> {
    if (ids.length === 0) return new Map();
    const rows = await this.prisma.rentalReview.groupBy({
      by: ['rentalId'],
      where: { rentalId: { in: ids } },
      _avg: { rating: true },
      _count: { _all: true },
    });
    return average(
      rows.map((row) => ({
        key: row.rentalId,
        avg: row._avg.rating,
        count: row._count._all,
      })),
    );
  }
}
