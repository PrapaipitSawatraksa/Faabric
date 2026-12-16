import { useEffect, useMemo, useState } from 'react';
import { Vector3 } from 'three';
import { FlowDots } from '../design-mode/FlowDots';

// Selected visible pipe centerlines in EDIZone.glb coordinates, in process order.
const pipeSegments: [number, number, number][][] = [
  [[5.43, 1.51, -1.65], [5.43, 1.51, 4.43]],
  [[6.92, 0.26, 6.38], [6.92, 0.26, 13.58]],
  [[5.72, 2.70, 12.43], [5.72, 2.70, 14.29], [4.21, 2.70, 14.29],
    [4.21, 3.24, 14.29], [3.01, 3.24, 14.29], [3.01, 2.93, 14.29]],
];

export const ediFreshnessMs = 30_000;

export function useEdiFreshReading(recordedAt: string | undefined) {
  const [expiredReading, setExpiredReading] = useState<string>();
  const expiresAt = recordedAt ? Date.parse(recordedAt) + ediFreshnessMs : NaN;

  useEffect(() => {
    if (!recordedAt || !Number.isFinite(expiresAt)) return;
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => setExpiredReading(recordedAt), remaining);
    return () => window.clearTimeout(timer);
  }, [expiresAt, recordedAt]);

  return recordedAt !== expiredReading && expiresAt > Date.now();
}

export function EdiPipeFlow({ flow, scale, offset }: {
  flow: number;
  scale: number;
  offset: Vector3;
}) {
  const [reduceMotion, setReduceMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduceMotion(query.matches);
    query.addEventListener('change', update);
    update();
    return () => query.removeEventListener('change', update);
  }, []);

  const paths = useMemo(() => pipeSegments.map(segment => segment.map(([x, y, z]) =>
    new Vector3(x, y, z).multiplyScalar(scale).add(offset))), [offset, scale]);

  if (reduceMotion) return null;

  // m³/h controls visual speed only; pipe cross sections are not part of the telemetry.
  const speed = Math.min(1.1, Math.max(0.1, flow * 0.2));
  return paths.map((points, index) => (
    <FlowDots key={index} points={points} radius={0.011} spacing={0.13} speed={speed} animateOnDemand />
  ));
}
