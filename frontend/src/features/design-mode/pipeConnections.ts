import { equipmentRole, isWaterTankKind, portNames, type Port, type PortOffsets, type Equipment, type EquipmentKind, type Triple } from './catalog';
import { waterTankModels } from './waterTankModels';
import type { GridPoint } from './pipeRoutes';

export type { Port } from './catalog';
export type PortEndpoint = { id: string; port: Port };
export type PipeEnds = { from?: string; to?: string; fromPort?: Port; toPort?: Port; color?: string; diameterScale?: number };
export type PipeConnection = PipeEnds & { from: string; to: string; bend?: GridPoint; waypoints?: GridPoint[] };

export function portDirection(port: Port) {
  return port.startsWith('in') ? 'in' : 'out';
}

export function isPort(value: unknown): value is Port {
  return portNames.some(port => port === value);
}

export function pipeKey(id: string, port: Port = 'out') {
  return id + ':' + port;
}

export function availablePorts(item: Equipment) {
  return portNames.filter(port => portPosition(item, port));
}

// Mouth coordinates from the bundled GLB, after applying its catalog placement and scale.
const tank3qPorts: Partial<Record<Port, Triple>> = {
  in1: [0, 0.16903153, 0.93835112],
  in2: [0, 1.49239857, 0.93835112],
  out1: [0, 0.16903153, -0.93835112],
  out2: [0, 1.49239857, -0.93835112],
};

export function orderPipeEndpoints(first: PortEndpoint, second: PortEndpoint) {
  if (portDirection(first.port) === portDirection(second.port)) return null;
  return portDirection(first.port) === 'out' ? [first, second] as const : [second, first] as const;
}

// Port mouths after catalog placement and normalization of EDI_Tap_Water.glb.
const ediTapWaterPorts: Partial<Record<Port, Triple>> = {
  in1: [0, 0.161247713, 0.895140522],
  in2: [0, 1.423674362, 0.895140522],
  out1: [0, 0.161247713, -0.895140522],
  out2: [0, 1.423674362, -0.895140522],
};

const ports: Partial<Record<EquipmentKind, [number, number]>> = {
  tank: [0.72, 0.74],
  filter: [0.52, 0.95],
  ro: [0.71, 0.64],
  edi: [0.91, 0.7],
  pump: [0.72, 0.64],
  valve: [0.87, 0.5075],
};

export function portPosition(item: Equipment, port: Port): Triple | null {
  if (isWaterTankKind(item.kind)) {
    const offsets: PortOffsets = waterTankModels[item.kind].ports;
    return offsets[port] ?? null;
  }
  if (item.kind === 'ediTapWater') return ediTapWaterPorts[port] ?? null;
  if (item.kind === 'tank3q') return tank3qPorts[port] ?? null;
  const customPosition = item.portOffsets?.[port];
  if (customPosition) return customPosition;
  if (port !== 'in' && port !== 'out') return null;
  if (item.portOffsets && portNames.some(name => name !== portDirection(name) &&
    portDirection(name) === port && item.portOffsets?.[name])) return null;
  const offset = item.modelAsset && equipmentRole(item) === 'valve' ? [0.87, 0.3] : ports[equipmentRole(item)];
  if (!offset) return null;
  return [port === 'out' ? offset[0] : -offset[0], offset[1], 0];
}

export function canConnect(
  items: Equipment[], pipes: PipeEnds[], from?: string, to?: string, fromPort: Port = 'out', toPort: Port = 'in',
) {
  if (from !== undefined && (portDirection(fromPort) !== 'out' ||
    !items.some(item => item.id === from && portPosition(item, fromPort)) ||
    pipes.some(pipe => pipe.from === from && (pipe.fromPort ?? 'out') === fromPort))) return false;
  if (to !== undefined && (portDirection(toPort) !== 'in' ||
    !items.some(item => item.id === to && portPosition(item, toPort)) ||
    pipes.some(pipe => pipe.to === to && (pipe.toPort ?? 'in') === toPort))) return false;
  if (from === undefined || to === undefined) return true;
  const outgoing = new Map<string, string[]>();
  for (const pipe of pipes) {
    if (!pipe.from || !pipe.to) continue;
    const targets = outgoing.get(pipe.from) ?? [];
    targets.push(pipe.to);
    outgoing.set(pipe.from, targets);
  }
  const seen = new Set<string>();
  const pending = [to];
  while (pending.length) {
    const next = pending.pop()!;
    if (next === from) return false;
    if (seen.has(next)) continue;
    seen.add(next);
    pending.push(...(outgoing.get(next) ?? []));
  }
  return true;
}
