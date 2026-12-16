const API = '';
export type DashboardHistoryRange = '1h' | '24h' | '7d';

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(API + path, {
    ...init, credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...init.headers }
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(body.error || 'เชื่อมต่อระบบไม่สำเร็จ', response.status);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
export const api = {
  health: () => request<{ status: string; mqtt: { state: Exclude<import('./types').MqttStatus, 'unavailable'>; connected: boolean } }>('/api/health'),
  login: (username: string, password: string) => request<{ user: import('./types').AppUser }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  register: (username: string, password: string, requestedRole: import('./types').Role) => request<{ username: string }>('/api/auth/register',
    { method: 'POST', body: JSON.stringify({ username, password, requestedRole }) }),
  users: () => request<{ users: import('./types').ManagedUser[] }>('/api/auth/users', { cache: 'no-store' }),
  setUserRole: (id: string, role: import('./types').Role) => request<{ user: import('./types').ManagedUser }>(
    '/api/auth/users/' + encodeURIComponent(id) + '/role', { method: 'PATCH', body: JSON.stringify({ role }) },
  ),
  removeUser: (id: string, mode: 'deactivate' | 'permanent') => request<void>(
    '/api/auth/users/' + encodeURIComponent(id) + '?mode=' + mode, { method: 'DELETE' },
  ),
  me: () => request<{ user: import('./types').AppUser }>('/api/auth/me', { cache: 'no-store' }),
  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),
  latest: (signal?: AbortSignal, topic?: string, device?: string, includeSubtopics = false) => {
    const query = new URLSearchParams();
    if (topic) {
      query.set('topic', topic);
      if (includeSubtopics) query.set('subtopics', '1');
    }
    if (device) query.set('device', device);
    return request<import('./types').TelemetryRow | null>(
      '/api/telemetry/latest' + (query.size ? '?' + query : ''), { signal, cache: 'no-store' },
    );
  },
  history: (signal?: AbortSignal, limit = 200, topic?: string) =>
    request<import('./types').TelemetryRow[]>('/api/telemetry/history?' + new URLSearchParams({ limit: String(limit), ...(topic ? { topic } : {}) }), { signal, cache: 'no-store' }),
  dashboardHistory: (range: DashboardHistoryRange, device: string, signal?: AbortSignal, topic?: string) =>
    request<import('./types').TelemetryRow[]>(
      '/api/telemetry/history?' + new URLSearchParams({ range, device, ...(topic ? { topic } : {}) }), { signal, cache: 'no-store' },
    ),
  reportOverview: (from: string, to: string, signal?: AbortSignal, device?: string) =>
    request<import('./types').ReportOverview>(
      '/api/reports/overview?' + new URLSearchParams({ from, to, ...(device ? { device } : {}) }),
      { signal },
    ),
  reportSummary: () => request<{telemetry_records:number; devices:number; latest_record:string|null}>('/api/reports/summary')
};
