export type MqttStatus = 'connecting' | 'connected' | 'disconnected' | 'reconnecting' | 'unavailable';
import type { Role } from './accountRoles';
export type { Role } from './accountRoles';
export interface AppUser { id: string; username: string; role: Role }
export interface ManagedUser extends AppUser {
  active: boolean;
  requestedRole: Role | null;
  lastSeenAt: string | null;
  online: boolean;
}
export interface TelemetryRow { device_id: string; topic: string; recorded_at: string; payload: Record<string, unknown> }


export interface ReportMetrics {
  flow: number | null;
  conductivity: number | null;
  resistivity: number | null;
  tank_level: number | null;
  feed_level?: number | null;
  tap_level?: number | null;
  ro1_level?: number | null;
  ro2_level?: number | null;
  ph?: number | null;
  velocity?: number | null;
}
export interface ReportOverview {
  device_id: string | null;
  devices?: string[];
  metric_stats?: Partial<Record<keyof ReportMetrics, { min: number | null; max: number | null }>>;
  summary: ReportMetrics & { samples: number };
  trend: (ReportMetrics & { at: string; samples: number })[];
  gap_count: number;
  gaps: { start_at: string; end_at: string }[];
  bucket_seconds: number;
}
