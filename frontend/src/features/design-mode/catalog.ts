import { waterTankModels } from './waterTankModels';

export function isWaterTankKind(value: string): value is keyof typeof waterTankModels {
  return Object.hasOwn(waterTankModels, value);
}

const waterTankKinds = Object.keys(waterTankModels) as (keyof typeof waterTankModels)[];

export const catalog = {
  custom: { th: 'โมเดล GLB', en: 'GLB model', color: '#7a9acf', model: null },
  tank: { th: 'ถังน้ำ', en: 'Water tank', color: '#47b8dc', model: 'WaterTank6Q.glb' },
  tank3q: { th: 'ถังน้ำ 3Q', en: 'Water tank 3Q', color: '#47b8dc', model: 'FAABRIC_Tank_3Q.glb' },
  ...waterTankModels,
  ediTapWater: { th: 'ถัง EDI Tap Water 3Q', en: 'EDI Tap Water 3Q', color: '#2069bd', model: 'EDI_Tap_Water.glb' },
  filter: { th: 'ชุดกรอง', en: 'Filter', color: '#56a992', model: null },
  ro: { th: 'ระบบ RO', en: 'RO unit', color: '#8f9fdf', model: null },
  edi: { th: 'EDI Stack', en: 'EDI Stack', color: '#559fdb', model: 'EDIStack.glb' },
  pump: { th: 'ปั๊ม', en: 'Pump', color: '#e5a955', model: null },
  valve: { th: 'วาล์ว', en: 'Valve', color: '#e88f75', model: 'Ball_Valve_Blue_Handle.glb' },
  sensor: { th: 'เซนเซอร์', en: 'Sensor', color: '#dc86bb', model: null },
  pipe: { th: 'ท่อและข้อต่อ', en: 'Pipe & fittings', color: '#86b2ca', model: null },
  compressor: { th: 'เครื่องอัดอากาศ', en: 'Air compressor', color: '#e5a955', model: null },
  airTank: { th: 'ถังพักลม', en: 'Air receiver', color: '#429cb3', model: null },
  zone: { th: 'โซน', en: 'Zone', color: '#5fbea3', model: null },
};

export type EquipmentKind = keyof typeof catalog;
export const categories = {
  edi: {
    label: 'EDI Water System',
    cover: 'waterTank6q',
    equipment: [...waterTankKinds, 'ediTapWater', 'filter', 'ro', 'edi', 'pump', 'valve', 'sensor', 'pipe', 'zone'],
  },
  air: {
    label: 'Air Compressor',
    cover: 'compressor',
    equipment: ['compressor', 'airTank', 'valve', 'sensor', 'pipe', 'zone'],
  },
} as const satisfies Record<string, { label: string; cover: EquipmentKind; equipment: readonly EquipmentKind[] }>;

export type Category = keyof typeof categories;
export type Triple = [number, number, number];
export type ToolMode = 'translate' | 'rotate' | 'scale';
export type CameraView = 'perspective' | 'front' | 'side' | 'top';

export const importedRoles = ['tank', 'pump', 'filter', 'ro', 'edi', 'valve'] as const;
export type ImportedRole = typeof importedRoles[number];

export function isImportedRole(value: unknown): value is ImportedRole {
  return importedRoles.some(role => role === value);
}

export function equipmentRole(item: Equipment): EquipmentKind {
  if (isWaterTankKind(item.kind) || item.kind === 'tank3q' || item.kind === 'ediTapWater') return 'tank';
  return item.kind === 'custom' ? item.importedRole ?? 'custom' : item.kind;
}

export const portNames = ['in', 'in1', 'in2', 'out', 'out1', 'out2'] as const;
export type Port = typeof portNames[number];
export type PortOffsets = Partial<Record<Port, Triple>>;

export type ModelAsset = { id: string; name: string };

export type Equipment = {
  id: string;
  kind: EquipmentKind;
  displayName?: string;
  locked?: boolean;
  valveClosed?: boolean;
  modelAsset?: ModelAsset;
  color?: string;
  shellTransparency?: number;
  importedRole?: ImportedRole;
  portOffsets?: PortOffsets;
  position: Triple;
  rotation: Triple;
  scale: Triple;
};

export const floorSize = 40;
export const dragType = 'application/x-faabric-equipment';
