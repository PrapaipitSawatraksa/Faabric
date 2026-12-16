import { catalog, equipmentRole, isWaterTankKind, type Equipment } from '../design-mode/catalog';
import type { DesignData } from '../design-mode/designProject';

export function isTransferTank(item: Equipment) {
  return equipmentRole(item) === 'tank' || importedTankCapacity(item) !== undefined;
}

function importedTankCapacity(item: Equipment) {
  const size = item.modelAsset?.name.match(/^Water_Tank_([1-6])Q_Beige\.glb$/i)?.[1];
  return size ? Number(size) : undefined;
}

export function findTankReceiver(design: DesignData | undefined, sourceId: string, targetId?: string) {
  if (!design || !sourceId) return undefined;
  const items = new Map(design.items.map(item => [item.id, item]));
  const source = items.get(sourceId);
  if (!source || !isTransferTank(source)) return undefined;
  const edges = [...design.pipes, ...design.routes];
  function paths(skipClosed: boolean) {
    const queue = [[sourceId]];
    const visited = new Set([sourceId]);
    const receivers = new Map<string, string[]>();
    for (const path of queue) {
      const from = path.at(-1);
      for (const edge of edges) {
        if (edge.from !== from || !edge.to || visited.has(edge.to)) continue;
        const item = items.get(edge.to);
        if (!item) continue;
        const next = [...path, item.id];
        if (isTransferTank(item)) {
          receivers.set(item.id, next);
          visited.add(item.id);
        } else if (item.kind === 'valve' && (!skipClosed || !item.valveClosed)) {
          queue.push(next);
          visited.add(item.id);
        }
      }
    }
    return receivers;
  }
  const reachable = paths(false);
  const id = targetId ?? reachable.keys().next().value;
  if (!id || !reachable.has(id)) return;
  const tank = items.get(id)!;
  const capacity = tankCapacity(tank);
  const openPath = paths(true).get(id);
  return { id, capacity, blocked: !openPath, openPath };
}

export function tankCapacity(tank?: Equipment) {
  if (!tank) return undefined;
  return isWaterTankKind(tank.kind) ? catalog[tank.kind].capacity
    : tank.kind === 'tank' ? 6 : tank.kind === 'tank3q' || tank.kind === 'ediTapWater' ? 3 : importedTankCapacity(tank);
}
