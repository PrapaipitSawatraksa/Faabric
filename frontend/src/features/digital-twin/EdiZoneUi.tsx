import { useEffect, useRef } from 'react';
import type { Language } from '../../shared/i18n';
import type { TelemetryRow } from '../../shared/types';
import { ediEquipment, warningLimit, type EdiLabelFilter, type EdiNode } from './EdiTelemetry';

export const ediViews = {
  overview: { th: 'ภาพรวม', en: 'Overview', nodes: [] },
  filters: { th: 'ถังกรอง', en: 'Filters', nodes: ['EDI TAP WATER TANK', 'FILTER TANK', 'RO1 BUFFER TANK'] },
  ro: { th: 'ชุด RO', en: 'RO skid', nodes: ['RO Membrane', 'PH', 'RO2 BUFFER TANK'] },
  storage: { th: 'ถังเก็บน้ำ', en: 'Storage', nodes: ['EDI TANK', '1WATER TANK3Q', '2WATER TANK 3Q', '3WATER TANK', '1WATER  6Q', '2WATER 6Q'] },
} satisfies Record<string, Record<Language, string> & { nodes: EdiNode[] }>;

export type EdiView = keyof typeof ediViews;

export function EdiZoneControls({ language, filter, onFilter, warnings, live }: {
  language: Language;
  filter: EdiLabelFilter;
  onFilter: (filter: EdiLabelFilter) => void;
  warnings: number;
  live: boolean;
}) {
  const th = language === 'th';
  const options = [
    ['all', th ? 'แสดงทั้งหมด' : 'Show all'],
    ['warnings', th ? 'เฉพาะแจ้งเตือน' : 'Warnings only'],
    ['hidden', th ? 'ซ่อนป้าย' : 'Hide labels'],
  ] as const;
  return <div className="twin-edi-controls twin-edi-surface">
    <div className="twin-edi-tabs" role="group" aria-label={th ? 'ฟิลเตอร์ป้าย' : 'Telemetry label filter'}>
      {options.map(([id, label]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => onFilter(id)}>
        {label}{id === 'warnings' && <span className="twin-edi-count">{warnings}</span>}
      </button>)}
    </div>
    <span className="twin-edi-live" data-live={live}><i aria-hidden="true" />
      {live ? 'Live SCADA' : (th ? 'รอข้อมูล MQTT' : 'Waiting for MQTT')}
    </span>
  </div>;
}

export function EdiCameraPresets({ language, preset, onPreset }: { language: Language; preset: EdiView; onPreset: (view: EdiView) => void }) {
  return <div className="twin-edi-presets twin-edi-surface" role="group" aria-label={language === 'th' ? 'มุมกล้อง' : 'Camera views'}>
    {(Object.keys(ediViews) as EdiView[]).map(view => <button type="button" key={view} aria-pressed={view === preset}
      onClick={() => onPreset(view)}>{ediViews[view][language]}</button>)}
  </div>;
}

export function EdiEquipmentDetails({ name, language, payload, live, onClose }: {
  name: EdiNode;
  language: Language;
  payload: TelemetryRow['payload'] | undefined;
  live: boolean;
  onClose: () => void;
}) {
  const th = language === 'th';
  const item = ediEquipment(name, payload);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => { close.current?.focus(); }, [name]);

  return <aside className="twin-edi-details twin-edi-surface" aria-labelledby="twin-edi-detail-title"
    onKeyDown={event => { if (event.key === 'Escape') onClose(); }}>
    <header>
      <div className="twin-edi-details-meta">
        <span className="twin-edi-live" data-live={live && item.hasData && !item.warning} data-warning={item.warning}>
          {item.warning ? (th ? '⚠ เฝ้าระวัง' : '⚠ Warning') : live && item.hasData ? (th ? 'ข้อมูลล่าสุด' : 'Current readings')
            : (th ? 'รอข้อมูล' : 'Waiting for data')}
        </span>
        <small>{name}</small>
      </div>
      <h2 id="twin-edi-detail-title">{name === 'RO Membrane' ? 'RO Membrane Skid' : item.label}</h2>
      {name === 'RO Membrane' && <p>{th ? 'ชุดกรองเยื่อเมมเบรน Reverse Osmosis' : 'Reverse osmosis membrane system'}</p>}
      <button type="button" ref={close} className="twin-edi-close" aria-label={th ? 'ปิดรายละเอียด' : 'Close details'} onClick={onClose}>×</button>
    </header>
    <div className="twin-edi-detail-content">
      <h3>{th ? 'ค่าพารามิเตอร์ล่าสุด' : 'Latest readings'}</h3>
      <dl>
        {item.rows.map(row => <div key={row.key} data-warning={row.warning}>
          <dt>{row.label}</dt>
          <dd>{row.formatted}{row.value !== null && row.unit ? ' ' + row.unit : ''}</dd>
          <small>{row.warning ? (th ? 'สูงกว่าเกณฑ์ที่ตั้งไว้ ' : 'Above configured threshold ') + warningLimit
            : row.value === null ? (th ? 'ยังไม่มีค่า' : 'No reading') : row.key}</small>
        </div>)}
      </dl>
    </div>
  </aside>;
}
