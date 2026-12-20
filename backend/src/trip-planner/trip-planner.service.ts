import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { LocationStatus, Prisma, type Itinerary } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { HOTEL_SEED, type PlannerHotel } from './data/hotels.seed';
import { findTown, TOWNS } from './data/towns';
import type {
  OptimizeTripDto,
  SaveItineraryDto,
  TownRouteDto,
} from './dto/trip-plan.dto';
import { parseOpeningHours, visitMinutesFor } from './opening-hours';
import { MAX_ROUTE_POINTS } from './road/ors.client';
import { distanceToLineKm, distanceKm, type Point } from './road/road-table';
import { RoadService } from './road/road.service';
import {
  orderNodes,
  planTrip,
  routeOrder,
  type PlannerPlace,
  type StartPoint,
  type TripPlan,
} from './route-planner';

const toDate = (value?: string) =>
  value ? new Date(`${value}T00:00:00.000Z`) : null;

// A place this close to the road through the picked towns is offered on the map route.
const ROUTE_CORRIDOR_KM = 12;

@Injectable()
export class TripPlannerService {
  private readonly logger = new Logger(TripPlannerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly roads: RoadService,
  ) {}

  towns() {
    return TOWNS;
  }

  // The stays the planner can suggest. Swap for a Hotel table query when one exists.
  private hotels(): PlannerHotel[] {
    return HOTEL_SEED;
  }

  // Every approved location with a map position, ready for planning.
  private async catalog(): Promise<PlannerPlace[]> {
    const rows = await this.prisma.location.findMany({
      where: {
        status: LocationStatus.APPROVED,
        latitude: { not: null },
        longitude: { not: null },
      },
      include: {
        photos: {
          orderBy: [{ isCover: 'desc' }, { position: 'asc' }],
          take: 1,
        },
      },
      orderBy: { locationId: 'asc' },
    });
    return rows.map((row) => ({
      id: row.locationId,
      name: row.name,
      district: row.district,
      categories: row.categories,
      image: row.photos[0]?.url ?? null,
      lat: row.latitude!,
      lng: row.longitude!,
      visitMinutes: visitMinutesFor(row.visitMinutes, row.categories),
      hours: parseOpeningHours(row.openingDays, row.categories),
    }));
  }

  // The selected places, in the order the ids were given.
  private async loadPlaces(ids: number[], catalog: PlannerPlace[]) {
    const byId = new Map(catalog.map((place) => [place.id, place]));
    const missing = ids.filter((id) => !byId.has(id));
    if (missing.length) {
      const unrouted = await this.prisma.location.findMany({
        where: {
          locationId: { in: missing },
          status: LocationStatus.APPROVED,
        },
        select: { name: true },
      });
      if (unrouted.length === missing.length)
        throw new BadRequestException(
          `${unrouted.map((row) => row.name).join(', ')} has no map position yet, so it cannot be routed.`,
        );
      throw new BadRequestException(
        'Some selected places are no longer available. Remove them and try again.',
      );
    }
    return ids.map((id) => byId.get(id)!);
  }

  async optimize(dto: OptimizeTripDto): Promise<TripPlan> {
    const catalog = await this.catalog();
    const places = await this.loadPlaces(dto.locationIds, catalog);
    const start: StartPoint = { ...dto.start, name: dto.start.name.trim() };
    const end: StartPoint | null = dto.end
      ? { ...dto.end, name: dto.end.name.trim() }
      : null;
    const hotels = this.hotels();
    const planWith = async (stayIds: string[]) => {
      const preferredStays = [...new Set(stayIds)].flatMap((id) =>
        hotels.filter((hotel) => hotel.id === id),
      );
      // The road table holds the start, the places, the end and then the preferred stays.
      const points: Point[] = [
        start,
        ...places,
        ...(end ? [end] : []),
        ...preferredStays,
      ];
      const road = await this.roads.table(points);
      return planTrip({
        start,
        end,
        places,
        requestedDays: dto.days,
        countMode: dto.countMode ?? 'travel',
        startDate: dto.startDate ?? null,
        road,
        towns: TOWNS,
        hotels,
        catalog,
        preferredStays,
      });
    };

    const chosen = dto.stayIds ?? [];
    let plan = await planWith(chosen);
    // A suggested hotel is not on the road table yet, so its drives were measured from
    // the area's last place. Plan again with it as a real stay, so every day starts and
    // ends at the hotel and later edits (skip, remove) are measured the same way.
    const suggested = plan.clusters
      .map((cluster) => cluster.stayHotelId)
      .filter((id): id is string => !!id && !chosen.includes(id));
    if (suggested.length) plan = await planWith([...chosen, ...suggested]);

    const byId = new Map(places.map((place) => [place.id, place]));
    const path: Point[] = [
      start,
      ...routeOrder(plan).map((id) => byId.get(id)!),
      ...(end ? [end] : []),
    ].slice(0, MAX_ROUTE_POINTS);
    const { line, measured } = await this.roads.line(path);
    plan.line = line;
    plan.lineMeasured = measured;
    return plan;
  }

  // The road through the picked towns, in the shortest order, and the places close to it.
  async townRoute(dto: TownRouteDto) {
    const towns = dto.townIds.map((id) => {
      const town = findTown(id);
      if (!town) throw new BadRequestException(`Unknown town: ${id}`);
      return town;
    });
    const start = dto.start ?? null;
    const end = dto.end ?? null;
    // Without a start point, the route begins at the first town picked.
    const head: Point = start ?? towns[0];
    const rest = start ? towns : towns.slice(1);
    const points: Point[] = [head, ...rest, ...(end ? [end] : [])];
    const road = await this.roads.table(points);
    const cost = (a: number, b: number) =>
      (road.minutes(a, b) + road.minutes(b, a)) / 2;
    const order = orderNodes(rest.length, cost, end ? rest.length + 1 : null);
    const ordered = [
      ...(start ? [] : [towns[0]]),
      ...order.map((node) => rest[node - 1]),
    ];

    const nodes = [0, ...order, ...(end ? [rest.length + 1] : [])];
    let km = 0;
    let minutes = 0;
    for (let i = 1; i < nodes.length; i++) {
      km += road.km(nodes[i - 1], nodes[i]);
      minutes += road.minutes(nodes[i - 1], nodes[i]);
    }

    const path: Point[] = [
      ...(start ? [start] : []),
      ...ordered,
      ...(end ? [end] : []),
    ];
    const { line, measured } = await this.roads.line(path);
    const catalog = await this.catalog();
    const places = catalog
      .map((place) => ({ place, offRouteKm: distanceToLineKm(place, line) }))
      .filter(({ offRouteKm }) => offRouteKm <= ROUTE_CORRIDOR_KM)
      .map(({ place, offRouteKm }) => {
        const nearest = towns.reduce((best, town) =>
          distanceKm(place, town) < distanceKm(place, best) ? town : best,
        );
        // Position along the route, so the list reads in driving order.
        let along = 0;
        let bestGap = Infinity;
        line.forEach(([lat, lng], index) => {
          const gap = distanceKm(place, { lat, lng });
          if (gap < bestGap) {
            bestGap = gap;
            along = index;
          }
        });
        return {
          id: place.id,
          offRouteKm: Math.round(offRouteKm * 10) / 10,
          nearTown: nearest.name,
          along,
        };
      })
      .sort((a, b) => a.along - b.along)
      .map(({ id, offRouteKm, nearTown }) => ({ id, offRouteKm, nearTown }));

    return {
      towns: ordered.map(({ id, name, district, lat, lng }) => ({
        id,
        name,
        district,
        lat,
        lng,
      })),
      km: Math.round(km),
      minutes: Math.round(minutes),
      roadSource: road.source,
      line,
      lineMeasured: measured,
      places,
    };
  }

  // ----- Saved itineraries -----

  async list(touristId: number) {
    const rows = await this.prisma.itinerary.findMany({
      where: { touristId },
      orderBy: { updatedAt: 'desc' },
    });
    const fresh = await Promise.all(rows.map((row) => this.upgrade(row)));
    return fresh.map((row) => this.toView(row));
  }

  async get(touristId: number, id: number) {
    return this.toView(await this.upgrade(await this.findOwn(touristId, id)));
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

  private inputOf(row: Itinerary): SaveItineraryDto {
    return {
      name: row.name,
      start: { name: row.startName, lat: row.startLat, lng: row.startLng },
      end:
        row.endName && row.endLat != null && row.endLng != null
          ? { name: row.endName, lat: row.endLat, lng: row.endLng }
          : undefined,
      locationIds: row.locationIds,
      // Only trips with exact dates have a fixed length; flexible ones are sized by their places.
      days: row.startDate ? row.days : undefined,
      countMode: row.countMode === 'destination' ? 'destination' : 'travel',
      startDate: row.startDate?.toISOString().slice(0, 10),
      hotelChoices: (row.hotelChoices ?? {}) as Record<string, string>,
    };
  }

  // Plans saved by the first planner have no day schedule: rebuild them once and keep the result.
  private async upgrade(row: Itinerary): Promise<Itinerary> {
    if ((row.plan as { version?: number } | null)?.version === 2) return row;
    try {
      return await this.prisma.itinerary.update({
        where: { itineraryId: row.itineraryId },
        data: await this.dataFrom(this.inputOf(row)),
      });
    } catch (error) {
      this.logger.warn(
        `Could not rebuild itinerary ${row.itineraryId}: ${String(error)}`,
      );
      return row;
    }
  }

  // The route is recomputed on save, and only stays offered for an overnight cluster are kept.
  private async dataFrom(dto: SaveItineraryDto) {
    const chosen = Object.values(dto.hotelChoices ?? {}).filter(
      (id): id is string => typeof id === 'string',
    );
    const plan = await this.optimize({ ...dto, stayIds: chosen });
    // Choices follow their hotel to whichever area now stays there.
    const hotelChoices: Record<string, string> = {};
    for (const cluster of plan.clusters)
      if (cluster.stayHotelId && chosen.includes(cluster.stayHotelId))
        hotelChoices[cluster.index] = cluster.stayHotelId;
    return {
      name: dto.name.trim(),
      days: plan.days,
      startDate: toDate(dto.startDate),
      startName: dto.start.name.trim(),
      startLat: dto.start.lat,
      startLng: dto.start.lng,
      endName: dto.end?.name.trim() ?? null,
      endLat: dto.end?.lat ?? null,
      endLng: dto.end?.lng ?? null,
      countMode: dto.countMode ?? 'travel',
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
      end:
        row.endName && row.endLat != null && row.endLng != null
          ? { name: row.endName, lat: row.endLat, lng: row.endLng }
          : null,
      countMode: row.countMode === 'destination' ? 'destination' : 'travel',
      locationIds: row.locationIds,
      hotelChoices: (row.hotelChoices ?? {}) as Record<string, string>,
      plan: row.plan as unknown as TripPlan,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
