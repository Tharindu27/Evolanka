import { Injectable, Logger } from '@nestjs/common';

// Thin client for the hosted OpenRouteService API (https://openrouteservice.org).
// Every call returns null instead of throwing, so the planner can fall back to estimates
// when the key is missing, the daily quota is used up or the service is down.

export type LatLng = { lat: number; lng: number };

export type OrsMatrix = {
  // km[i][j] and minutes[i][j]; null where ORS found no road between the two points.
  km: (number | null)[][];
  minutes: (number | null)[][];
};

const BASE_URL = 'https://api.openrouteservice.org';
const PROFILE = 'driving-car';
const TIMEOUT_MS = 12_000;
// After a quota or server error, stop calling for a while instead of failing every request.
const COOLDOWN_MS = 10 * 60_000;
// How far a place may be from the nearest road and still be routed (national parks, hill tops, beaches).
const SNAP_RADIUS_M = 5_000;
export const MAX_MATRIX_POINTS = 50; // hosted limit: 3,500 origin x destination pairs
export const MAX_ROUTE_POINTS = 50; // hosted limit: 50 waypoints

const toLngLat = (point: LatLng) => [point.lng, point.lat];

@Injectable()
export class OrsClient {
  private readonly logger = new Logger(OrsClient.name);
  private pausedUntil = 0;

  private get key() {
    return process.env.ORS_API_KEY?.trim() || '';
  }

  get enabled() {
    return Boolean(this.key) && Date.now() >= this.pausedUntil;
  }

  private async post<T>(path: string, body: unknown): Promise<T | null> {
    if (!this.enabled) return null;
    try {
      const response = await fetch(`${BASE_URL}${path}`, {
        method: 'POST',
        headers: {
          Authorization: this.key,
          'Content-Type': 'application/json',
          Accept: 'application/json, application/geo+json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) {
        const text = (await response.text()).slice(0, 300);
        // 401/403: bad key; 429: quota; 5xx: outage. All of them pause calls for a while.
        if (
          response.status === 401 ||
          response.status === 403 ||
          response.status === 429 ||
          response.status >= 500
        ) {
          this.pausedUntil = Date.now() + COOLDOWN_MS;
        }
        this.logger.warn(`ORS ${path} failed (${response.status}): ${text}`);
        return null;
      }
      return (await response.json()) as T;
    } catch (error) {
      this.logger.warn(
        `ORS ${path} unreachable: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }

  // Moves each point onto the nearest road; a point with no road within the radius is kept as it is.
  async snap(points: LatLng[]): Promise<LatLng[] | null> {
    type SnapResponse = {
      locations?: ({ location?: [number, number] } | null)[];
    };
    const result = await this.post<SnapResponse>(`/v2/snap/${PROFILE}`, {
      locations: points.map(toLngLat),
      radius: SNAP_RADIUS_M,
    });
    if (!result?.locations || result.locations.length !== points.length)
      return null;
    return points.map((point, index) => {
      const snapped = result.locations![index]?.location;
      return snapped ? { lng: snapped[0], lat: snapped[1] } : point;
    });
  }

  async matrix(points: LatLng[]): Promise<OrsMatrix | null> {
    if (points.length < 2 || points.length > MAX_MATRIX_POINTS) return null;
    type MatrixResponse = {
      distances?: (number | null)[][];
      durations?: (number | null)[][];
    };
    const result = await this.post<MatrixResponse>(`/v2/matrix/${PROFILE}`, {
      locations: points.map(toLngLat),
      metrics: ['distance', 'duration'],
      units: 'km',
    });
    if (!result?.distances || !result.durations) return null;
    return {
      km: result.distances,
      minutes: result.durations.map((row) =>
        row.map((seconds) => (seconds == null ? null : seconds / 60)),
      ),
    };
  }

  // The road line through the points in order, as [lat, lng] pairs, with its length and drive time.
  async route(
    points: LatLng[],
  ): Promise<{ line: [number, number][]; km: number; minutes: number } | null> {
    if (points.length < 2 || points.length > MAX_ROUTE_POINTS) return null;
    type RouteResponse = {
      features?: {
        geometry?: { coordinates?: [number, number][] };
        properties?: { summary?: { distance?: number; duration?: number } };
      }[];
    };
    const result = await this.post<RouteResponse>(
      `/v2/directions/${PROFILE}/geojson`,
      {
        coordinates: points.map(toLngLat),
        // -1: no limit on how far a waypoint may be from a road.
        radiuses: points.map(() => -1),
        instructions: false,
      },
    );
    const feature = result?.features?.[0];
    const coordinates = feature?.geometry?.coordinates;
    if (!coordinates?.length) return null;
    return {
      line: coordinates.map(([lng, lat]) => [lat, lng]),
      km: (feature?.properties?.summary?.distance ?? 0) / 1000,
      minutes: (feature?.properties?.summary?.duration ?? 0) / 60,
    };
  }
}
