import { useEffect, useState } from 'react';
import { Html } from '@react-three/drei';
import { Box3, Vector3, type Object3D } from 'three';
import { api } from '../../shared/api';
import { numericTelemetryField } from '../../shared/telemetryPayload';
import type { TelemetryRow } from '../../shared/types';

const topic = import.meta.env.VITE_EDI_MQTT_TOPIC?.trim() || 'dplus/EDI';
export const ediDevice = import.meta.env.VITE_EDI_DEVICE_ID?.trim() || 'EDI01';
const refreshMs = 5000;

const bindings = {
  'EDI TAP WATER TANK': { label: 'EDI Tap Water', fields: [{ keys: ['level_tank_1_percent', 'EDItappercent', 'tank1_level'], unit: '%' }] },
  'MEDIUM TYANK': { label: 'Water Tank', fields: [{ keys: ['level_tank_2_percent', 'Watertankpercent'], unit: '%' }] },
  'RO1 BUFFER TANK': { label: 'RO1 Buffer', fields: [{ keys: ['level_tank_3_percent', 'RO1percent', 'tank3_level'], unit: '%' }] },
  'RO2 BUFFER TANK': { label: 'RO2 Buffer', fields: [{ keys: ['level_tank_4_percent', 'RO2percent', 'tank4_level'], unit: '%' }] },
  'EDI TANK': { label: 'EDI Tank', fields: [{ keys: ['level_tank_5_percent', 'EDItankpercent', 'tank5_level'], unit: '%' },
    { label: 'Resistivity', keys: ['edi_resistvity', 'edi_resistivity'], unit: 'MΩ·cm' }] },
  '1WATER TANK3Q': { label: '3Q Tank 1', fields: [{ keys: ['waterTank3q_1_percent'], unit: '%' }] },
  '2WATER TANK 3Q': { label: '3Q Tank 2', fields: [{ keys: ['waterTank3q_2_percent'], unit: '%' }] },
  '3WATER TANK': { label: '3Q Tank 3', fields: [{ keys: ['waterTank3q_3_percent'], unit: '%' }] },
  '1WATER  6Q': { label: '6Q Tank 1', fields: [{ keys: ['waterTank6q_1_percent'], unit: '%' }] },
  '2WATER 6Q': { label: '6Q Tank 2', fields: [{ keys: ['waterTank6q_2_percent'], unit: '%' }] },
  'FILTER TANK': { label: 'Filter Tanks', fields: [
    { label: 'Sand', keys: ['pressureSand'] },
    { label: 'Carbon', keys: ['pressureCarbon'] },
    { label: 'Resin', keys: ['pressureResin'] },
  ] },
  'RO Membrane': { label: 'RO Membrane', fields: [
    { label: 'RO1 ΔP', keys: ['diffpressureRO1', 'diff_pressure_1'], pressure: true },
    { label: 'RO2 ΔP', keys: ['diffpressureRO2', 'diff_pressure_2'], pressure: true },
    { label: 'RO1 raw', keys: ['diff_pressure_1_analog'] },
    { label: 'RO2 raw', keys: ['diff_pressure_2_analog'] },
  ] },
  'Conductivity RO1': { label: 'RO1 Conductivity', fields: [{ keys: ['conductivity_ro1'], unit: 'µS/cm' }] },
  'Conductivity RO2': { label: 'RO2 Conductivity', fields: [{ keys: ['conductivity_ro2'], unit: 'µS/cm' }] },
  PH: { label: 'pH Sensor', fields: [{ keys: ['ph'], unit: 'pH' }] },
} satisfies Record<string, Binding>;

type Binding = { label: string; fields: { label?: string; keys: string[]; unit?: string; pressure?: boolean }[] };

export function getEdiAnchors(model: Object3D, scale: number, offset: Vector3) {
  const anchors: { name: EdiNode; position: Vector3; bounds: Box3 }[] = [];
  model.traverse(node => {
    // GLTFLoader keeps the original Blender name in userData.name.
    const name = getEdiNode(node);
    if (!name) return;
    const box = new Box3().setFromObject(node);
    if (box.isEmpty()) return;
    const position = box.getCenter(new Vector3());
    position.y = box.max.y;
    position.multiplyScalar(scale).add(offset);
    box.min.multiplyScalar(scale).add(offset);
    box.max.multiplyScalar(scale).add(offset);
    anchors.push({ name, position, bounds: box });
  });
  return anchors;
}

export function useEdiTelemetry(enabled: boolean) {
  const [state, setState] = useState<{ row?: TelemetryRow | null; failed: boolean }>({ failed: false });
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let timer: number | undefined;
    setState({ failed: false });

    async function refresh() {
      try {
        const row = await api.latest(controller.signal, topic, ediDevice);
        if (!controller.signal.aborted) setState({ row, failed: false });
      } catch {
        if (!controller.signal.aborted) setState(current => ({ ...current, failed: true }));
      }
      if (!controller.signal.aborted) timer = window.setTimeout(refresh, refreshMs);
    }

    void refresh();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [enabled]);
  return state;
}

export type EdiNode = keyof typeof bindings;
export type EdiLabelFilter = 'all' | 'warnings' | 'hidden';

export function getEdiNode(node: Object3D): EdiNode | undefined {
  const name = (typeof node.userData.name === 'string' ? node.userData.name : node.name).trim();
  return Object.hasOwn(bindings, name) ? name as EdiNode : undefined;
}

const pressureUnit = import.meta.env.VITE_EDI_RO_DP_UNIT?.trim();
const limit = Number(import.meta.env.VITE_EDI_RO_DP_WARN_ABOVE);
export const warningLimit = Number.isFinite(limit) && limit > 0 ? limit : null;
const format = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });

export function ediEquipment(name: EdiNode, payload: TelemetryRow['payload'] | undefined) {
  const binding: Binding = bindings[name];
  const rows = binding.fields.map(({ label, keys, unit, pressure }) => {
    const value = numericTelemetryField(payload, keys);
    return {
      key: keys[0], label: label ?? binding.label, value, unit: pressure ? pressureUnit : unit,
      formatted: value === null ? '—' : format.format(value),
      warning: Boolean(pressure && warningLimit !== null && value !== null && value > warningLimit),
    };
  });
  return { label: binding.label, rows, warning: rows.some(row => row.warning), hasData: rows.some(row => row.value !== null) };
}

export function ediStatus(payload: TelemetryRow['payload'] | undefined) {
  const equipment = (Object.keys(bindings) as EdiNode[]).map(name => ediEquipment(name, payload));
  return {
    warnings: equipment.filter(item => item.warning).length,
    active: equipment.filter(item => item.hasData && !item.warning).length,
  };
}

export function EdiReadouts({ anchors, payload, filter, selected, onSelect, fresh }: {
  anchors: ReturnType<typeof getEdiAnchors>;
  payload: TelemetryRow['payload'] | undefined;
  filter: EdiLabelFilter;
  selected: EdiNode | null;
  onSelect: (node: EdiNode) => void;
  fresh: boolean;
}) {
  if (filter === 'hidden') return null;
  return anchors.map(({ name, position }) => {
    const item = ediEquipment(name, payload);
    if (!item.hasData || (filter === 'warnings' && !item.warning)) return null;
    const rows = item.rows.filter(row => row.value !== null);
    const level = rows.find(row => row.unit === '%' && row.value !== null && row.value >= 0 && row.value <= 100)?.value;
    return <Html key={name} position={position} wrapperClass="twin-edi-readout-anchor" zIndexRange={[30, 1]}>
      <div className="twin-edi-readout" data-model-node={name} data-warning={item.warning} data-selected={selected === name}>
        <button type="button" className="twin-edi-readout-button" aria-label={item.label}
          aria-pressed={selected === name} onClick={() => onSelect(name)}>
          <b>{item.label}<i data-live={fresh} aria-hidden="true" /></b>
          <span className="twin-edi-readout-values" data-layout={name === 'RO Membrane' ? 'matrix' : rows.length === 1 ? 'single' : 'list'}>
            {rows.map(({ key, label, unit, formatted, warning }) => (
              <span className="twin-edi-reading" key={key} data-warning={warning}>
                {label !== item.label && <small>{label}</small>}
                <strong>{formatted}{unit && <small> {unit}</small>}</strong>
              </span>
            ))}
          </span>
        </button>
        {level !== undefined && level !== null && <div className="twin-edi-meter" role="meter" aria-label={item.label}
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={level}>
          <span style={{ transform: `scaleX(${level / 100})` }} />
        </div>}
      </div>
    </Html>;
  });
}
