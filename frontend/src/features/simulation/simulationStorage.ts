import { simulateWaterBalance, type WaterScenario } from './waterBalance';

const storageKey = 'faabric.saved-simulations.v1';
export const maxSimulationName = 80;

export type SimulationRun = {
  scenario: WaterScenario;
  baseline: WaterScenario | null;
  designId: string;
  tankId: string;
  inletTankId?: string;
  progress: number;
};

export type SavedSimulation = SimulationRun & {
  id: string;
  name: string;
  savedAt: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isScenario(value: unknown): value is WaterScenario {
  if (!isRecord(value)) return false;
  const { capacity, startPercent, inflow, demand, hours } = value;
  if (typeof capacity !== 'number' || typeof startPercent !== 'number' ||
    typeof inflow !== 'number' || typeof demand !== 'number' || typeof hours !== 'number') return false;
  try {
    simulateWaterBalance({ capacity, startPercent, inflow, demand, hours });
    return capacity <= 1_000_000 && inflow <= 1_000_000 && demand <= 1_000_000 && hours <= 8760;
  } catch {
    return false;
  }
}

function isSavedSimulation(value: unknown): value is SavedSimulation {
  return isRecord(value) && typeof value.id === 'string' && value.id.length > 0 &&
    typeof value.name === 'string' && value.name.trim().length > 0 && value.name.length <= maxSimulationName &&
    typeof value.savedAt === 'string' && Number.isFinite(Date.parse(value.savedAt)) &&
    typeof value.designId === 'string' && typeof value.tankId === 'string' &&
    (value.inletTankId === undefined || typeof value.inletTankId === 'string') &&
    typeof value.progress === 'number' && value.progress >= 0 && value.progress <= 1 &&
    isScenario(value.scenario) && (value.baseline === null || isScenario(value.baseline));
}

export function readSavedSimulations(): SavedSimulation[] {
  const stored = localStorage.getItem(storageKey);
  if (stored === null) return [];
  const records: unknown = JSON.parse(stored);
  if (!Array.isArray(records) || !records.every(isSavedSimulation)) throw new Error('Invalid saved simulations');
  return records;
}

export function saveSimulation(name: string, run: SimulationRun): SavedSimulation[] {
  const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), part => part.toString(16).padStart(8, '0')).join('');
  const record: SavedSimulation = { ...run, id, name: name.trim(), savedAt: new Date().toISOString() };
  if (!isSavedSimulation(record)) throw new Error('Invalid simulation');
  const next = [record, ...readSavedSimulations()];
  localStorage.setItem(storageKey, JSON.stringify(next));
  return next;
}
