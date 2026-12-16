import { useMemo } from 'react';
import { Quaternion, Vector3 } from 'three';
import { usePipeGrab, type PipeGrab } from './usePipeGrab';
import { FlowDots } from './FlowDots';
import type { GridPoint } from './pipeRoutes';

import type { PipeSocket } from './pipeSocket';

export const floorPipeHeight = 0.065;
const up = new Vector3(0, 1, 0);

export function FloorPipe({ points, start, end, flow, active, preview, onSelect, color, onGrab, diameterScale = 1 }: {
  points: GridPoint[];
  start?: PipeSocket | null;
  end?: PipeSocket | null;
  flow?: boolean;
  active?: boolean;
  preview?: boolean;
  onSelect?: () => void;
  onGrab?: PipeGrab;
  diameterScale?: number;
  color?: string;
}) {
  const path = useMemo(() => floorPipePath(points, start, end), [points, start, end]);
  return <PipePath path={path} radius={Math.min(start?.radius ?? 0.07, end?.radius ?? 0.07) * diameterScale}
    complete={Boolean(start && end)} {...{ active, preview, flow, onSelect, color, onGrab }} />;
}

export function floorPipePath(points: GridPoint[], start?: PipeSocket | null, end?: PipeSocket | null) {
  const height = floorPipeHeight;
  const coordinates = points.map(([x, z]) => new Vector3(x, height, z));
  if (start && coordinates.length) {
    const first = coordinates[0];
    coordinates.unshift(start.seat, start.lead, new Vector3(start.lead.x, height, start.lead.z), new Vector3(first.x, height, start.lead.z));
  }
  if (end && coordinates.length) {
    const last = coordinates.at(-1)!;
    coordinates.push(new Vector3(end.lead.x, height, last.z), new Vector3(end.lead.x, height, end.lead.z), end.lead, end.seat);
  }
  return coordinates.filter((point, index) => index === 0 || !point.equals(coordinates[index - 1]));
}

export function PipePath({ path, radius, complete, flow, active, preview, onSelect, onGrab, color: colorOverride }: {
  path: Vector3[]; radius: number; complete: boolean; flow?: boolean;
  active?: boolean; preview?: boolean; onSelect?: () => void; onGrab?: PipeGrab;
  color?: string;
}) {
  const { skipClick, ...grabEvents } = usePipeGrab(onGrab);
  const pipeColor = colorOverride ?? (active ? '#ee911f' : '#4cc8ed');
  const segments = path.slice(1).map((point, index) => {
    const previous = path[index];
    const direction = point.clone().sub(previous);
    const length = direction.length();
    return { center: previous.clone().lerp(point, 0.5), length, rotation: new Quaternion().setFromUnitVectors(up, direction.normalize()) };
  });
  const arrow = complete ? segments.reduce<(typeof segments)[number] | undefined>(
    (longest, segment) => !longest || segment.length > longest.length ? segment : longest, undefined) : undefined;
  return <group {...grabEvents} onClick={onSelect ? event => {
    if (skipClick.current || event.delta > 4) return;
    event.stopPropagation();
    onSelect();
  } : undefined}>
    {path.map((point, index) => <mesh key={index} position={point}>
      <sphereGeometry args={[radius, 8, 6]} />
      <meshBasicMaterial color={pipeColor} transparent={preview} opacity={preview ? 0.55 : 1} />
    </mesh>)}
    {segments.map(({ center, length, rotation }, index) => <mesh key={index} position={center} quaternion={rotation}>
      <cylinderGeometry args={[radius, radius, length, 8]} />
      <meshBasicMaterial color={pipeColor} transparent={preview} opacity={preview ? 0.55 : 1} />
    </mesh>)}
    {arrow && <mesh position={arrow.center} quaternion={arrow.rotation}>
      <coneGeometry args={[radius * 1.8, Math.min(0.33, arrow.length), 12]} />
      <meshBasicMaterial color="#075e80" />
    </mesh>}
    {complete && flow && <FlowDots points={path} radius={radius * 1.12} />}
  </group>;
}
