import { floorSize, type Equipment } from './catalog';
import { canConnect, type PipeConnection, type PipeEnds, type Port } from './pipeConnections';

export type GridPoint = [number, number];
export type PipeRoute = { id: string; points: GridPoint[]; } & PipeEnds;
export const maxRoutePoints = 257;
export const maxPipeRoutes = 512;

export function snapPipePoint(x: number, z: number): GridPoint {
  const bound = (value: number) => Math.max(-floorSize / 2, Math.min(floorSize / 2, Math.round(value)));
  return [bound(x), bound(z)];
}

export function extendRoute(points: GridPoint[], point: GridPoint): GridPoint[] {
  const last = points.at(-1);
  if (!last) return [point];

  const dx = Math.abs(point[0] - last[0]);
  const dz = Math.abs(point[1] - last[1]);
  if (!dx && !dz) return points;
  const elbow: GridPoint = dx >= dz ? [point[0], last[1]] : [last[0], point[1]];
  return dx && dz ? [...points, elbow, point] : [...points, point];
}

export function moveRouteBend(points: GridPoint[], index: number, point: GridPoint): GridPoint[] {
  const current = points[index];
  if (!current || (current[0] === point[0] && current[1] === point[1])) return points;
  const previous = points[index - 1];
  const next = points[index + 1];
  const incoming: GridPoint[] = previous
    ? [previous[0] === current[0] ? [previous[0], point[1]] : [point[0], previous[1]]] : [];
  // When dragging a straight segment, leave the new point on the opposite axis
  // so the two adjacent legs cannot double back over the same segment.
  const straight = previous && next && ((previous[0] === current[0]) === (next[0] === current[0]));
  const outgoing: GridPoint[] = next
    ? [(next[0] === current[0]) !== Boolean(straight) ? [next[0], point[1]] : [point[0], next[1]]] : [];
  const updated = [...points.slice(0, index), ...incoming, point, ...outgoing, ...points.slice(index + 1)]
    .filter(([x, z], i, result) => !i || x !== result[i - 1][0] || z !== result[i - 1][1]);
  return updated.length >= Math.min(points.length, 2) && updated.length <= maxRoutePoints ? updated : points;
}

export function grabRoutePoint(points: GridPoint[], x: number, z: number) {
  if (points.length === 0) return { points: [snapPipePoint(x, z)], index: 0 };
  let distance = Infinity;
  let segment = 0;
  let point = points[0];
  for (let index = 0; index < points.length - 1; index++) {
    const [ax, az] = points[index];
    const [bx, bz] = points[index + 1];
    const px = Math.max(Math.min(ax, bx), Math.min(Math.max(ax, bx), x));
    const pz = Math.max(Math.min(az, bz), Math.min(Math.max(az, bz), z));
    const candidate = (x - px) ** 2 + (z - pz) ** 2;
    if (candidate >= distance) continue;
    distance = candidate;
    segment = index;
    point = snapPipePoint(px, pz);
  }
  const next = points[segment + 1];
  if (point[0] === points[segment][0] && point[1] === points[segment][1]) return { points, index: segment };
  if (!next || (point[0] === next[0] && point[1] === next[1]) || points.length >= maxRoutePoints) {
    return { points, index: next ? segment + 1 : segment };
  }
  return { points: [...points.slice(0, segment + 1), point, ...points.slice(segment + 1)], index: segment + 1 };
}

export function pipePointsWithApproaches(points: GridPoint[], start?: GridPoint, end?: GridPoint) {
  if (!points.length) return points;
  const first = points[0];
  const last = points[points.length - 1];
  const before: GridPoint[] = start ? [start, [first[0], start[1]]] : [];
  const after: GridPoint[] = end ? [[end[0], last[1]], end] : [];
  const extended = [...before, ...points, ...after]
    .filter(([x, z], index, list) => !index || x !== list[index - 1][0] || z !== list[index - 1][1]);
  return extended.length <= maxRoutePoints ? extended : points;
}

export function canAttachRoute(
  items: Equipment[], pipes: PipeConnection[], routes: PipeRoute[],
  from?: string, to?: string, fromPort?: Port, toPort?: Port,
) {
  return canConnect(items, [...pipes, ...routes], from, to, fromPort, toPort);
}
