import type { TelemetryRow } from './types';

type Payload = TelemetryRow['payload'];

function readings(payload: Payload): Payload | undefined {
  const data = Object.hasOwn(payload, 'data') ? payload.data : undefined;
  if (data && typeof data === 'object' && !Array.isArray(data)) return data as Payload;
}

export function telemetryFieldNames(payload: Payload): string[] {
  return [...new Set([...Object.keys(readings(payload) ?? {}), ...Object.keys(payload)])];
}

export function telemetryField(payload: Payload | undefined, key: string): unknown {
  if (!payload) return undefined;
  const data = readings(payload);
  if (data && Object.hasOwn(data, key)) return data[key];
  return Object.hasOwn(payload, key) ? payload[key] : undefined;
}


export function numericTelemetryField(payload: Payload | undefined, keys: readonly string[]): number | null {
  for (const key of keys) {
    const raw = telemetryField(payload, key);
    const value = typeof raw === 'string' && raw.trim() ? Number(raw) : raw;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return null;
}
