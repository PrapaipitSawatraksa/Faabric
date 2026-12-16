import { catalog, floorSize, isImportedRole, portNames, type Equipment, type EquipmentKind, type Triple } from './catalog';

import { canConnect, isPort, type PipeConnection } from './pipeConnections';

import { canAttachRoute, maxPipeRoutes, maxRoutePoints, type GridPoint, type PipeRoute } from './pipeRoutes';

const legacyStorageKey = 'faabric.design-project.v1';
const libraryStorageKey = 'faabric.design-library.v1';
export const maxDesignNameLength = 80;

export type DesignData = { items: Equipment[]; pipes: PipeConnection[]; routes: PipeRoute[] };
export type SavedDesign = DesignData & { id: string; name: string };
export const maxProjectBytes = 160_000_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isTriple(value: unknown): value is Triple {
  return Array.isArray(value) && value.length === 3 &&
    value.every(number => typeof number === 'number' && Number.isFinite(number));
}

export function readProject(text: string): DesignData {
  const project: unknown = JSON.parse(text);
  if (!isRecord(project) || project.format !== 'faabric-design' || (project.version !== 1 && project.version !== 2 && project.version !== 3 && project.version !== 4 && project.version !== 5) ||
    !Array.isArray(project.items) || project.items.length > 5000) {
    throw new Error('Invalid design file');
  }

  const items = readItems(project.items);
  const pipes = readPipes(project.version === 1 ? undefined : project.pipes, items);
  return { items, pipes, routes: readRoutes(project.routes, items, pipes) };
}

function readItems(items: unknown[]): Equipment[] {
  if (items.length > 5000) throw new Error('Too many design items');
  const ids = new Set<string>();
  return items.map(item => {
    if (!isRecord(item)) throw new Error('Invalid design equipment');
    const { id, kind, position, rotation, scale, shellTransparency, locked, valveClosed } = item;
    if (typeof id !== 'string' || !/^[1-9][0-9]{0,8}$/.test(id) || ids.has(id) ||
      typeof kind !== 'string' || !Object.hasOwn(catalog, kind) ||
      !isTriple(position) || !isTriple(rotation) || !isTriple(scale) ||
      (locked !== undefined && typeof locked !== 'boolean') ||
      (valveClosed !== undefined && (kind !== 'valve' || typeof valveClosed !== 'boolean'))) {
      throw new Error('Invalid design equipment');
    }
    if (shellTransparency !== undefined &&
      (typeof shellTransparency !== 'number' || !Number.isInteger(shellTransparency) || shellTransparency < 0 || shellTransparency > 100)) {
      throw new Error('Invalid shell transparency');
    }
    const color = item.color;
    if (color !== undefined && (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color))) throw new Error('Invalid equipment color');
    ids.add(id);
    const displayName = item.displayName;
    if (displayName !== undefined && (typeof displayName !== 'string' || displayName.length > 80)) throw new Error('Invalid model name');
    const transform = { ...(displayName?.trim() ? { displayName: displayName.trim() } : {}), ...(color !== undefined ? { color } : {}), id, position, rotation, scale,
      ...(shellTransparency !== undefined ? { shellTransparency } : {}), ...(locked === true ? { locked } : {}), ...(valveClosed === true ? { valveClosed } : {}) };
    if (kind === 'custom') {
      const asset = item.modelAsset;
      if (!isRecord(asset) || typeof asset.id !== 'string' || !/^[a-f0-9]{32}$/.test(asset.id) ||
        typeof asset.name !== 'string' || !asset.name || asset.name.length > 180) throw new Error('Invalid GLB asset');
      const role = item.importedRole;
      const offsets = item.portOffsets;
      if (role !== undefined && !isImportedRole(role)) throw new Error('Invalid GLB equipment role');
      const portOffsets: Equipment['portOffsets'] = {};
      if (offsets !== undefined) {
        if (!isRecord(offsets)) throw new Error('Invalid GLB port offsets');
        for (const port of portNames) {
          const value = offsets[port];
          if (value === undefined) continue;
          if (!isTriple(value)) throw new Error('Invalid GLB port position');
          portOffsets[port] = value;
        }
      }
      return {
        ...transform, kind, modelAsset: { id: asset.id, name: asset.name },
        ...(role ? { importedRole: role } : {}),
        ...(Object.keys(portOffsets).length ? { portOffsets } : {}),
      };
    }
    return { ...transform, kind: kind as EquipmentKind };
  });
}

function readPipes(value: unknown, items: Equipment[]): PipeConnection[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > items.length * 3) throw new Error('Invalid pipes');
  const pipes: PipeConnection[] = [];
  for (const pipe of value as unknown[]) {
    if (!isRecord(pipe) || typeof pipe.from !== 'string' || typeof pipe.to !== 'string' ||
      (pipe.fromPort !== undefined && !isPort(pipe.fromPort)) ||
      (pipe.toPort !== undefined && !isPort(pipe.toPort)) ||
      !canConnect(items, pipes, pipe.from, pipe.to, pipe.fromPort, pipe.toPort)) throw new Error('Invalid pipe connection');
    if (pipe.bend !== undefined && !isGridPoint(pipe.bend)) throw new Error('Invalid pipe bend');
    const waypoints = pipe.waypoints === undefined ? undefined : readPipePoints(pipe.waypoints);
    if (pipe.color !== undefined && (typeof pipe.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(pipe.color))) {
      throw new Error('Invalid pipe color');
    }
    const diameterScale = readDiameterScale(pipe.diameterScale);
    pipes.push({ diameterScale, from: pipe.from, to: pipe.to, fromPort: pipe.fromPort, toPort: pipe.toPort,
      ...(pipe.color ? { color: pipe.color } : {}), ...(pipe.bend ? { bend: pipe.bend } : {}), ...(waypoints ? { waypoints } : {}) });
  }
  return pipes;
}

function isGridPoint(value: unknown): value is GridPoint {
  return Array.isArray(value) && value.length === 2 && value.every(coordinate =>
    typeof coordinate === 'number' && Number.isInteger(coordinate) && Math.abs(coordinate) <= floorSize / 2);
}

function readPipePoints(value: unknown): GridPoint[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > maxRoutePoints || !value.every(isGridPoint)) {
    throw new Error('Invalid pipe points');
  }
  if (value.some(([x, z], index) => {
    if (!index) return false;
    const [previousX, previousZ] = value[index - 1];
    return (x === previousX) === (z === previousZ);
  })) throw new Error('Pipe routes need distinct points on a single axis per segment');
  return value;
}

function readRoutes(value: unknown, items: Equipment[], pipes: PipeConnection[]): PipeRoute[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > maxPipeRoutes) throw new Error('Invalid pipe routes');
  const ids = new Set<string>();
  const routes: PipeRoute[] = [];
  for (const route of value as unknown[]) {
    if (!isRecord(route) || typeof route.id !== 'string' || !route.id || route.id.length > 64 || ids.has(route.id) ||
      (route.color !== undefined && (typeof route.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(route.color)))) throw new Error('Invalid pipe route');
    const points = readPipePoints(route.points);
    ids.add(route.id);
    const { from, to, fromPort, toPort } = route;
    if ((from !== undefined && typeof from !== 'string') || (to !== undefined && typeof to !== 'string') ||
      (fromPort !== undefined && (!from || !isPort(fromPort))) ||
      (toPort !== undefined && (!to || !isPort(toPort))) ||
      points.length < 2 && !(from && to) || !canAttachRoute(items, pipes, routes, from, to, fromPort, toPort)) {
      throw new Error('Invalid route ports');
    }
    const diameterScale = readDiameterScale(route.diameterScale);
    routes.push({ diameterScale, id: route.id, points, ...(from ? { from } : {}), ...(to ? { to } : {}), fromPort, toPort, ...(route.color ? { color: route.color } : {}) });
  }
  return routes;
}

export function writeProject(design: DesignData) {
  return JSON.stringify({ format: 'faabric-design', version: 4, ...design }, null, 2);
}

export function readDesignLibrary() {
  const stored = localStorage.getItem(libraryStorageKey);
  if (stored === null) return null;
  const library: unknown = JSON.parse(stored);
  if (!isRecord(library) || library.version !== 1 || !Array.isArray(library.designs)) {
    throw new Error('Invalid saved design library');
  }

  const ids = new Set<string>();
  const designs: SavedDesign[] = library.designs.map((design: unknown) => {
    if (!isRecord(design) || typeof design.id !== 'string' || !design.id || ids.has(design.id) ||
      typeof design.name !== 'string' || !design.name.trim() ||
      design.name.length > maxDesignNameLength || !Array.isArray(design.items)) {
      throw new Error('Invalid saved design');
    }
    ids.add(design.id);
    const items = readItems(design.items);
    const pipes = readPipes(design.pipes, items);
    return { id: design.id, name: design.name, items, pipes, routes: readRoutes(design.routes, items, pipes) };
  });
  const active = designs.find(design => design.id === library.activeId) ?? null;
  return { designs, active };
}

export function restoreDesignWorkspace() {
  try {
    const library = readDesignLibrary();
    if (library) return { ...library, items: library.active?.items ?? [], pipes: library.active?.pipes ?? [], routes: library.active?.routes ?? [] };
    const legacy = localStorage.getItem(legacyStorageKey);
    if (legacy) return { designs: [], active: null, ...readProject(legacy) };
  } catch {
    // Keep the stored data intact if it could not be read.
  }
  return { designs: [], active: null, items: [], pipes: [], routes: [] };
}

export function saveDesign(design: SavedDesign) {
  const existing = readDesignLibrary()?.designs ?? [];
  if (existing.some(entry => entry.id !== design.id &&
    entry.name.toLowerCase() === design.name.toLowerCase())) return null;

  readPipes(design.pipes, readItems(design.items));
  readRoutes(design.routes, design.items, design.pipes);
  const designs = existing.some(entry => entry.id === design.id)
    ? existing.map(entry => entry.id === design.id ? design : entry)
    : [...existing, design];

  localStorage.setItem(libraryStorageKey, JSON.stringify({ version: 1, activeId: design.id, designs }));
  return designs;
}

export function removeSavedDesign(id: string, openId: string | null) {
  const library = readDesignLibrary();
  if (!library) return { designs: [], active: null };

  const index = library.designs.findIndex(design => design.id === id);
  const designs = library.designs.filter(design => design.id !== id);
  const active = openId === id
    ? designs[Math.min(Math.max(index, 0), designs.length - 1)] ?? null
    : designs.find(design => design.id === openId) ??
      designs.find(design => design.id === library.active?.id) ?? null;

  if (index !== -1) {
    localStorage.setItem(libraryStorageKey, JSON.stringify({
      version: 1,
      activeId: active?.id ?? null,
      designs,
    }));
  }
  return { designs, active };
}

function readDiameterScale(value: unknown): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0.25 || value > 4) {
    throw new Error('Invalid pipe diameter scale');
  }
  return value;
}
