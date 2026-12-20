// Distances between the points of one plan, by index. Built by RoadService from real road data
// where it can, and from the straight-line estimate below where it cannot.

export type Point = { lat: number; lng: number };

export type RoadTable = {
  km(from: number, to: number): number;
  minutes(from: number, to: number): number;
  // False where the value is a straight-line estimate rather than a real road distance.
  measured(from: number, to: number): boolean;
  source: 'road' | 'estimate' | 'mixed';
};

export const ROAD_FACTOR = 1.35; // roads are about a third longer than the straight line
export const AVERAGE_SPEED_KMH = 38; // typical Sri Lankan intercity driving speed

const toRad = (deg: number) => (deg * Math.PI) / 180;

// Great-circle distance in km.
export const distanceKm = (a: Point, b: Point) => {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};

export const estimateKm = (a: Point, b: Point) =>
  Math.round(distanceKm(a, b) * ROAD_FACTOR * 10) / 10;

export const minutesForKm = (km: number) =>
  Math.round((km / AVERAGE_SPEED_KMH) * 60);

export const estimateMinutes = (a: Point, b: Point) =>
  minutesForKm(estimateKm(a, b));

// A table from straight-line estimates only: used in tests and when no road data is available.
export const estimateTable = (points: Point[]): RoadTable => ({
  km: (i, j) => (i === j ? 0 : estimateKm(points[i], points[j])),
  minutes: (i, j) => (i === j ? 0 : estimateMinutes(points[i], points[j])),
  measured: () => false,
  source: 'estimate',
});

// Flat projection in km around a reference latitude; accurate enough across an island this size.
export const projector = (referenceLat: number) => {
  const kmPerLng = 111.32 * Math.cos(toRad(referenceLat));
  return (point: Point) => ({ x: point.lng * kmPerLng, y: point.lat * 110.57 });
};

// Shortest distance in km from a point to a polyline of [lat, lng] pairs.
export const distanceToLineKm = (point: Point, line: [number, number][]) => {
  if (!line.length) return Infinity;
  const project = projector(point.lat);
  const p = project(point);
  let best = Infinity;
  for (let i = 0; i < line.length; i++) {
    const a = project({ lat: line[i][0], lng: line[i][1] });
    const b =
      i + 1 < line.length
        ? project({ lat: line[i + 1][0], lng: line[i + 1][1] })
        : a;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;
    const t = lengthSq
      ? Math.max(
          0,
          Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq),
        )
      : 0;
    const distance = Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
    if (distance < best) best = distance;
  }
  return best;
};

// Douglas-Peucker: drops points that bend the line by less than the tolerance (degrees, ~100 m).
export const simplifyLine = (
  line: [number, number][],
  tolerance = 0.0009,
): [number, number][] => {
  if (line.length <= 2) return line;
  const keep = new Uint8Array(line.length);
  keep[0] = 1;
  keep[line.length - 1] = 1;
  const stack: [number, number][] = [[0, line.length - 1]];
  while (stack.length) {
    const [first, last] = stack.pop()!;
    const [ax, ay] = line[first];
    const [bx, by] = line[last];
    const dx = bx - ax;
    const dy = by - ay;
    const length = Math.hypot(dx, dy) || 1e-12;
    let worst = -1;
    let worstDistance = tolerance;
    for (let i = first + 1; i < last; i++) {
      const distance =
        Math.abs(dy * line[i][0] - dx * line[i][1] + bx * ay - by * ax) /
        length;
      if (distance > worstDistance) {
        worst = i;
        worstDistance = distance;
      }
    }
    if (worst > 0) {
      keep[worst] = 1;
      stack.push([first, worst], [worst, last]);
    }
  }
  return line
    .filter((_, index) => keep[index])
    .map(([lat, lng]) => [
      Math.round(lat * 1e5) / 1e5,
      Math.round(lng * 1e5) / 1e5,
    ]);
};
