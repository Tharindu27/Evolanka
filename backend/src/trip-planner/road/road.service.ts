import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { MAX_MATRIX_POINTS, OrsClient, type LatLng } from './ors.client';
import {
  estimateKm,
  estimateMinutes,
  simplifyLine,
  type RoadTable,
} from './road-table';

// Road distances and drive times between points: from the RoadLeg cache, then OpenRouteService,
// then a straight-line estimate for anything still unknown. Places do not move, so most pairs are
// fetched once and served from the cache afterwards, which keeps us well inside the free ORS quota.

// ORS assumes posted speeds; Sri Lankan roads are slower (towns, bends, buses), so its times are stretched.
export const DRIVE_TIME_FACTOR = 1.25;
const CACHE_DAYS = 180;
const LINE_CACHE_SIZE = 300;

export const pointKey = (point: LatLng) =>
  `${point.lat.toFixed(4)},${point.lng.toFixed(4)}`;

type Leg = { km: number; minutes: number };

@Injectable()
export class RoadService {
  private readonly logger = new Logger(RoadService.name);
  private readonly snapped = new Map<string, LatLng>();
  private readonly lines = new Map<
    string,
    { line: [number, number][]; measured: boolean }
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly ors: OrsClient,
  ) {}

  get live() {
    return this.ors.enabled;
  }

  async table(points: LatLng[]): Promise<RoadTable> {
    const keys = points.map(pointKey);
    const unique = [...new Set(keys)];
    const legs = new Map<string, Leg>();

    if (unique.length > 1) {
      const since = new Date(Date.now() - CACHE_DAYS * 24 * 60 * 60_000);
      try {
        const rows = await this.prisma.roadLeg.findMany({
          where: {
            fromKey: { in: unique },
            toKey: { in: unique },
            createdAt: { gte: since },
          },
        });
        for (const row of rows)
          legs.set(`${row.fromKey}|${row.toKey}`, {
            km: row.km,
            minutes: row.minutes,
          });
      } catch (error) {
        this.logger.warn(`Road cache unavailable: ${String(error)}`);
      }

      const missing = unique.some((a) =>
        unique.some((b) => a !== b && !legs.has(`${a}|${b}`)),
      );
      if (missing && unique.length <= MAX_MATRIX_POINTS && this.ors.enabled)
        await this.fetchMatrix(unique, points, keys, legs);
    }

    let measuredPairs = 0;
    let estimatedPairs = 0;
    const lookup = (i: number, j: number): Leg & { measured: boolean } => {
      if (keys[i] === keys[j]) return { km: 0, minutes: 0, measured: true };
      const leg = legs.get(`${keys[i]}|${keys[j]}`);
      if (leg) return { ...leg, measured: true };
      return {
        km: estimateKm(points[i], points[j]),
        minutes: estimateMinutes(points[i], points[j]),
        measured: false,
      };
    };
    for (let i = 0; i < points.length; i++)
      for (let j = 0; j < points.length; j++)
        if (keys[i] !== keys[j]) {
          if (legs.has(`${keys[i]}|${keys[j]}`)) measuredPairs++;
          else estimatedPairs++;
        }

    return {
      km: (i, j) => lookup(i, j).km,
      minutes: (i, j) => lookup(i, j).minutes,
      measured: (i, j) => lookup(i, j).measured,
      source: !estimatedPairs ? 'road' : !measuredPairs ? 'estimate' : 'mixed',
    };
  }

  private async fetchMatrix(
    unique: string[],
    points: LatLng[],
    keys: string[],
    legs: Map<string, Leg>,
  ) {
    const byKey = new Map(keys.map((key, index) => [key, points[index]]));
    const raw = unique.map((key) => byKey.get(key)!);

    // Snap once per point, so places a little off the road (parks, peaks, beaches) can be routed.
    const unsnapped = unique.filter((key) => !this.snapped.has(key));
    if (unsnapped.length) {
      const result = await this.ors.snap(
        unsnapped.map((key) => byKey.get(key)!),
      );
      if (result)
        unsnapped.forEach((key, index) => this.snapped.set(key, result[index]));
    }
    const routable = unique.map(
      (key, index) => this.snapped.get(key) ?? raw[index],
    );

    const matrix = await this.ors.matrix(routable);
    if (!matrix) return;

    const rows: {
      fromKey: string;
      toKey: string;
      km: number;
      minutes: number;
    }[] = [];
    unique.forEach((from, i) =>
      unique.forEach((to, j) => {
        const km = matrix.km[i]?.[j];
        const minutes = matrix.minutes[i]?.[j];
        if (i === j || km == null || minutes == null) return;
        const leg = {
          km: Math.round(km * 10) / 10,
          minutes: Math.round(minutes * DRIVE_TIME_FACTOR),
        };
        legs.set(`${from}|${to}`, leg);
        rows.push({ fromKey: from, toKey: to, ...leg });
      }),
    );
    if (!rows.length) return;
    try {
      // Replace stale rows (older than the cache window) as well as adding new ones.
      await this.prisma.roadLeg.deleteMany({
        where: {
          OR: rows.map(({ fromKey, toKey }) => ({ fromKey, toKey })),
        },
      });
      await this.prisma.roadLeg.createMany({
        data: rows,
        skipDuplicates: true,
      });
    } catch (error) {
      this.logger.warn(`Could not cache road legs: ${String(error)}`);
    }
  }

  // The road line through the points in order, as [lat, lng] pairs. Falls back to straight lines.
  async line(
    points: LatLng[],
  ): Promise<{ line: [number, number][]; measured: boolean }> {
    const straight = {
      line: points.map((point) => [point.lat, point.lng] as [number, number]),
      measured: false,
    };
    if (points.length < 2) return straight;
    const cacheKey = points.map(pointKey).join(';');
    const cached = this.lines.get(cacheKey);
    if (cached) return cached;

    const route = await this.ors.route(points);
    if (!route) return straight;
    const result = { line: simplifyLine(route.line), measured: true };
    if (this.lines.size >= LINE_CACHE_SIZE) {
      // Maps keep insertion order: drop the oldest line.
      const [oldest] = this.lines.keys();
      this.lines.delete(oldest);
    }
    this.lines.set(cacheKey, result);
    return result;
  }
}
