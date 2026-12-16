import { useEffect, useRef, useState } from 'react';
import { api } from '../../shared/api';
import { telemetryFieldNames } from '../../shared/telemetryPayload';
import type { Language } from '../../shared/i18n';
import type { TelemetryRow } from '../../shared/types';
import { CustomWidgetBuilder } from './CustomWidgetBuilder';
import { reading } from './DashboardChart';
import { makeDashboardId, widgetFieldLimit, widgets, type CustomWidget, type DashboardSystem, type WidgetFormat } from './dashboardLayouts';

const library = [
  { format: 'value', icon: 'M3 17l6-6 4 4 8-8m-6 0h6v6', en: 'KPI Telemetry Card', th: 'การ์ดตัวเลข KPI' },
  { format: 'line', icon: 'M4 4v16h16M7 14l4-4 3 2 5-5', en: 'Live Line Chart', th: 'กราฟเส้นสด' },
  { format: 'gauge', icon: 'M5 18a8 8 0 1 1 14 0M12 14l3-4', en: 'Radial Gauge Meter', th: 'มาตรวัดแบบวงโค้ง' },
  { format: 'twin', icon: 'm12 3 8 4.5v9L12 21l-8-4.5v-9L12 3ZM4 7.5l8 4.5 8-4.5M12 12v9', en: '3D Twin Viewport', th: 'หน้าต่างดิจิทัลทวิน 3D' },
  { format: 'health', icon: 'M20 12a8 8 0 1 1-4-7m-8 7 3 3 8-8', en: 'Equipment Status & Health', th: 'สถานะอุปกรณ์และ MQTT' },
] as const;

type SensorKey = NonNullable<CustomWidget['sensor']>;
const sensorKeys = (Object.keys(widgets) as (keyof typeof widgets)[]).filter((key): key is SensorKey => key !== 'status');
const airFields = [
  { field: 'discharge_pressure_bar', en: 'Discharge pressure', th: 'แรงดันลมขาออก', unit: 'bar' },
  { field: 'air_flow_m3_min', en: 'Air flow', th: 'อัตราการไหลของลม', unit: 'm³/min' },
  { field: 'dew_point_c', en: 'Dew point', th: 'จุดน้ำค้าง', unit: '°C' },
  { field: 'motor_current_a', en: 'Motor current', th: 'กระแสมอเตอร์', unit: 'A' },
];

export function WidgetLibrary({ language, system, onAdd, onClose }: {
  language: Language;
  system: DashboardSystem;
  onAdd: (widget: CustomWidget, format: WidgetFormat) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const customButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const [building, setBuilding] = useState(false);
  const [selection, setSelection] = useState('');
  const [packets, setPackets] = useState<TelemetryRow[]>([]);
  const thai = language === 'th';
  useEffect(() => {
    dialog.current?.showModal();
    const controller = new AbortController();
    void Promise.allSettled([api.latest(controller.signal), api.history(controller.signal, 100)])
      .then(([latest, recent]) => {
        if (controller.signal.aborted) return;
        const history = recent.status === 'fulfilled' ? recent.value : [];
        setPackets(latest.status === 'fulfilled' && latest.value ? [latest.value, ...history] : history);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!building && returnFocus.current) {
      customButton.current?.focus();
      returnFocus.current = false;
    }
  }, [building]);

  const known: { key: string; field: string; label: string; unit: string; sensor?: SensorKey }[] = system === 'edi'
    ? sensorKeys.map(sensor => {
      const definition = widgets[sensor];
      return { key: sensor, field: definition.fields[0], label: definition[language], unit: definition.unit, sensor };
    })
    : airFields.map(item => ({ key: item.field, field: item.field, label: item[language], unit: item.unit }));
  const knownFields = new Set(system === 'edi' ? sensorKeys.flatMap(sensor => [...widgets[sensor].fields]) : airFields.map(item => item.field));
  const topics = [...new Set(packets.map(packet => packet.topic).filter(Boolean))];
  const available = topics.flatMap((topic, index) => {
    const rows = packets.filter(packet => packet.topic === topic);
    const fields = new Map<string, number>();
    for (const packet of rows) {
      for (const field of telemetryFieldNames(packet.payload)) {
        if (!field.trim() || field.length > widgetFieldLimit || fields.has(field)) continue;
        const value = reading(packet.payload, [field]);
        if (value !== null) fields.set(field, value);
      }
    }
    const matching = known.flatMap(option => {
      const field = (option.sensor ? widgets[option.sensor].fields : [option.field])
        .find(key => fields.has(key));
      return field ? [{ ...option, field, key: index ? `${index}:${option.key}` : option.key, topic, value: fields.get(field) }] : [];
    });
    const extra = [...fields].filter(([field]) => !knownFields.has(field)).map(([field, value]) => ({
      key: `${index}:field:${field}`, field, label: field, unit: '', sensor: undefined, topic, value,
    }));
    return [...matching, ...extra];
  });
  const options = [
    ...available,
    ...known.filter(option => !available.some(item => item.key === option.key || (option.sensor ? item.sensor === option.sensor : item.field === option.field)))
      .map(option => ({ ...option, topic: undefined, value: undefined })),
  ];
  const sensor = options.find(option => option.key === selection) ?? options[0];

  return <dialog className="dashboard-widget-library" ref={dialog} aria-labelledby="dashboard-widget-library-title" onClose={onClose}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) event.currentTarget.close();
    }}>
    <header>
      <div>
        <h2 id="dashboard-widget-library-title">{thai ? 'คลังวิดเจ็ต' : 'Add Widget Library'}</h2>
        <p>{thai ? 'เลือกฟิลด์จาก MQTT และประเภทวิดเจ็ต' : 'Select an MQTT sensor field and choose a widget'}</p>
      </div>
      <button type="button" className="widget-library-close" onClick={() => dialog.current?.close()}
        aria-label={thai ? 'ปิดคลังวิดเจ็ต' : 'Close widget library'}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
          strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
      </button>
    </header>
    {building ? <div className="widget-library-manual">
      <CustomWidgetBuilder language={language} onCancel={() => {
        returnFocus.current = true;
        setBuilding(false);
      }} onAdd={widget => {
        onAdd(widget, 'value');
        dialog.current?.close();
      }} />
    </div> : <>
      <div className="widget-library-binding">
        <label htmlFor="widget-library-sensor">{thai ? 'แหล่งข้อมูล MQTT' : 'Bind MQTT sensor topic'}</label>
        <div className="widget-library-sensor-control">
          <select id="widget-library-sensor" value={sensor.key} onChange={event => setSelection(event.currentTarget.value)}>
            {options.map(option => <option key={option.key} value={option.key}>
              {option.topic && `${option.topic} · `}{option.label}
              {option.value === undefined ? ` — ${option.field}` : ` (${option.value.toLocaleString()}${option.unit ? ` ${option.unit}` : ''})`}
            </option>)}
          </select>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
            strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
        </div>
      </div>
      <div className="widget-library-items">
        {library.filter(item => item.format !== 'twin' || system === 'edi').map(item => <button type="button" key={item.format}
          data-format={item.format} onClick={() => {
            onAdd({
              id: `custom-${makeDashboardId()}`,
              label: sensor.label,
              field: sensor.field,
              unit: sensor.unit,
              ...(sensor.sensor ? { sensor: sensor.sensor } : {}),
              ...(sensor.topic ? { topic: sensor.topic } : {}),
            }, item.format);
            dialog.current?.close();
          }}>
          <span className="widget-library-icon"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
            strokeLinecap="round" strokeLinejoin="round"><path d={item.icon} /></svg></span>
          <strong className="widget-library-title">{item[language]}</strong>
          <span className="widget-library-add" aria-hidden="true">+</span>
        </button>)}
      </div>
      <footer className="widget-library-footer">
        <button ref={customButton} type="button" className="widget-library-custom" onClick={() => setBuilding(true)}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
            strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
          <span>{thai ? 'สร้างวิดเจ็ตเอง' : 'Create custom widget'}</span>
        </button>
      </footer>
    </>}
  </dialog>;
}
