import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { LocationStatus, Prisma, type Itinerary } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { HOTEL_SEED, type PlannerHotel } from './data/hotels.seed';
import { TOWNS } from './data/towns';
import type { OptimizeTripDto, SaveItineraryDto } from './dto/trip-plan.dto';
import { planTrip, type PlannerPlace, type TripPlan } from './route-planner';

const toDate = (value?: string) =>
  value ? new Date(`${value}T00:00:00.000Z`) : null;

@Injectable()
export class TripPlannerService {
  constructor(private readonly prisma: PrismaService) {}

  towns() {
    return TOWNS;
  }

  // The stays the planner can suggest. Swap for a Hotel table query when one exists.
  private hotels(): PlannerHotel[] {
    return HOTEL_SEED;
  }

  // Approved locations with coordinates, in the order the ids were given.
  private async loadPlaces(ids: number[]): Promise<PlannerPlace[]> {
    const rows = await this.prisma.location.findMany({
      where: { locationId: { in: ids }, status: LocationStatus.APPROVED },
      include: {
        photos: {
          orderBy: [{ isCover: 'desc' }, { position: 'asc' }],
          take: 1,
        },
      },
    });
    const missing = ids.filter(
      (id) => !rows.some((row) => row.locationId === id),
    );
    if (missing.length)
      throw new BadRequestException(
        'Some selected places are no longer available. Remove them and try again.',
      );

    const noCoordinates = rows.filter(
      (row) => row.latitude == null || row.longitude == null,
    );
    if (noCoordinates.length) {
      throw new BadRequestException(
        `${noCoordinates.map((row) => row.name).join(', ')} has no map position yet, so it cannot be routed.`,
      );
    }

    return rows.map((row) => ({
      id: row.locationId,
      name: row.name,
      district: row.district,
      categories: row.categories,
      image: row.photos[0]?.url ?? null,
      lat: row.latitude!,
      lng: row.longitude!,
    }));
  }

  async optimize(dto: OptimizeTripDto): Promise<TripPlan> {
    const places = await this.loadPlaces(dto.locationIds);
    return planTrip(dto.start, places, dto.days, TOWNS, this.hotels());
  }

  // ----- Saved itineraries -----

  async list(touristId: number) {
    const rows = await this.prisma.itinerary.findMany({
      where: { touristId },
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((row) => this.toView(row));
  }

  async get(touristId: number, id: number) {
    return this.toView(await this.findOwn(touristId, id));
  }

  async create(touristId: number, dto: SaveItineraryDto) {
    const data = await this.dataFrom(dto);
    const row = await this.prisma.itinerary.create({
      data: { ...data, touristId },
    });
    return this.toView(row);
  }

  async update(touristId: number, id: number, dto: SaveItineraryDto) {
    await this.findOwn(touristId, id);
    const row = await this.prisma.itinerary.update({
      where: { itineraryId: id },
      data: await this.dataFrom(dto),
    });
    return this.toView(row);
  }

  async remove(touristId: number, id: number) {
    await this.findOwn(touristId, id);
    await this.prisma.itinerary.delete({ where: { itineraryId: id } });
    return { deleted: true };
  }

  private async findOwn(touristId: number, id: number) {
    const row = await this.prisma.itinerary.findUnique({
      where: { itineraryId: id },
    });
    if (!row || row.touristId !== touristId)
      throw new NotFoundException('Itinerary not found');
    return row;
  }

  // The route is recomputed on save, and only stays offered for an overnight cluster are kept.
  private async dataFrom(dto: SaveItineraryDto) {
    const plan = await this.optimize(dto);
    const hotelChoices: Record<string, string> = {};
    for (const [key, hotelId] of Object.entries(dto.hotelChoices ?? {})) {
      const cluster = plan.clusters[Number(key)];
      if (
        typeof hotelId === 'string' &&
        cluster?.hotels.some((hotel) => hotel.id === hotelId)
      )
        hotelChoices[key] = hotelId;
    }
    return {
      name: dto.name.trim(),
      days: plan.days,
      startDate: toDate(dto.startDate),
      startName: dto.start.name.trim(),
      startLat: dto.start.lat,
      startLng: dto.start.lng,
      locationIds: dto.locationIds,
      hotelChoices,
      plan: plan as unknown as Prisma.InputJsonValue,
    };
  }

  private toView(row: Itinerary) {
    return {
      id: row.itineraryId,
      name: row.name,
      days: row.days,
      startDate: row.startDate?.toISOString().slice(0, 10) ?? null,
      start: { name: row.startName, lat: row.startLat, lng: row.startLng },
      locationIds: row.locationIds,
      hotelChoices: (row.hotelChoices ?? {}) as Record<string, string>,
      plan: row.plan as unknown as TripPlan,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
