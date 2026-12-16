import { telemetryField } from '../../shared/telemetryPayload';
import type { CSSProperties } from 'react';
import { t, type Language } from '../../shared/i18n';
import type { MqttStatus, TelemetryRow } from '../../shared/types';
import { DigitalTwin } from '../digital-twin/DigitalTwin';
import { DashboardChart, reading } from './DashboardChart';
import { WidgetAppearanceControls } from './WidgetAppearanceControls';
import { useWidgetPointerLayout } from './useWidgetPointerLayout';
import { formatFor, formatsFor, widgetDefinition, widgetGridColumns, widgetSizeIds, type DashboardLayout, type Widget, type WidgetAppearance, type WidgetDimensions, type WidgetFormat, type WidgetSize } from './dashboardLayouts';

export type WidgetControls = {
  onDrop: (id: Widget, target: Widget, after: boolean) => void;
  onMove: (id: Widget, offset: number) => void;
  onResize: (id: Widget, size: WidgetSize) => void;
  onResizeDimensions: (id: Widget, dimensions: WidgetDimensions) => void;
  onFormatChange: (id: Widget, format: WidgetFormat) => void;
  onAppearanceChange: (id: Widget, appearance: WidgetAppearance) => void;
  onRemove: (id: Widget) => void;
};

const sizeLabels: Record<WidgetSize, string> = { small: '1x', medium: '2x', large: '3x', full: 'Full' };

function equipmentStatus(value: unknown, thai: boolean) {
  if (typeof value === 'boolean') return value ? (thai ? 'ทำงาน' : 'Active') : (thai ? 'หยุด' : 'Inactive');
  if (typeof value === 'number') return String(value);
  return typeof value === 'string' && value.trim() ? value : '—';
}

export function DashboardWidgetCard({ id, layout, language, row, history, mqttStatus, controls, index }: {
  id: Widget;
  layout: DashboardLayout;
  language: Language;
  row?: TelemetryRow | null;
  history?: TelemetryRow[];
  mqttStatus: MqttStatus;
  controls?: WidgetControls;
  index: number;
}) {
  const { cardRef, preview, handle } = useWidgetPointerLayout({
    onDrop: (target, after) => controls?.onDrop(id, target, after),
    onResize: dimensions => controls?.onResizeDimensions(id, dimensions),
  });
  const definition = widgetDefinition(id, layout.customWidgets);
  if (!definition) return null;
  const thai = language === 'th';
  const custom = layout.customWidgets?.find(widget => widget.id === id);
  const boundRow = custom?.topic && custom.topic !== row?.topic ? undefined : row;
  const samples = custom?.topic ? history?.filter(item => item.topic === custom.topic) : history;
  const title = layout.appearances?.[id]?.title ?? definition[language];
  const format = formatFor(id, layout.formats?.[id], layout.customWidgets);
  const size = layout.appearances?.[id]?.size ?? (id === 'status' || format === 'health' ? 'full' : format === 'line' ? 'medium' : 'small');
  const nextSize = widgetSizeIds[(widgetSizeIds.indexOf(size) + 1) % widgetSizeIds.length];
  const appearance = layout.appearances?.[id];
  const columns = preview.columns ?? appearance?.columns;
  const height = preview.height ?? appearance?.height;
  const style = {
    '--widget-color': appearance?.color,
    '--widget-columns': columns,
    '--widget-tablet-columns': columns !== undefined ? (columns > widgetGridColumns / 2 ? 2 : 1) : undefined,
    '--widget-height': height !== undefined ? `${height}px` : undefined,
  } as CSSProperties;
  const locale = thai ? 'th-TH' : 'en-GB';
  const value = reading(boundRow?.payload, definition.fields)
    ?? samples?.map(entry => reading(entry.payload, definition.fields)).find(value => value !== null)
    ?? null;
  const number = (input: number) => input.toLocaleString(locale, { maximumFractionDigits: 3 });
  const readings = samples?.flatMap(entry => reading(entry.payload, definition.fields) ?? []) ?? [];
  const average = readings.length ? readings.reduce((total, input) => total + input, 0) / readings.length : null;
  const delta = value !== null && average !== null && average !== 0 ? (value - average) / Math.abs(average) * 100 : null;
  const topic = custom?.topic ?? (value !== null ? boundRow?.topic : undefined);
  const field = custom?.field ?? definition.fields.find(key => reading(boundRow?.payload, [key]) !== null) ?? definition.fields[0];
  const binding = [topic, field].filter(Boolean).join(' · ');
  const display = <span className="dashboard-card-value">
    <strong>{value === null ? '—' : number(value)}</strong>
    {definition.unit && <small>{definition.unit}</small>}
  </span>;

  return <article ref={cardRef} className="dashboard-panel dashboard-widget dashboard-telemetry-card"
    data-format={format} data-widget-id={id} data-size={size} data-custom-width={columns !== undefined}
    data-custom-height={height !== undefined} style={style} aria-label={title}>
    <div className="dashboard-card-header">
      {controls && <button type="button" className="dashboard-widget-grip" {...handle('move')}
        title={thai ? 'ลากเพื่อย้ายวิดเจ็ต' : 'Drag to move widget'}
        aria-label={thai ? `ลากเพื่อย้าย ${title}` : `Drag to move ${title}`}
        onKeyDown={event => {
          if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
          event.preventDefault();
          controls.onMove(id, event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1);
        }}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="9" cy="5" r="1.6" /><circle cx="15" cy="5" r="1.6" />
          <circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" />
          <circle cx="9" cy="19" r="1.6" /><circle cx="15" cy="19" r="1.6" />
        </svg>
      </button>}
      <div className="dashboard-card-identity">
        <h2>{title}</h2>
        {binding && <code title={binding}>{binding}</code>}
      </div>
      {controls && <div className="dashboard-card-controls">
        <button type="button" disabled={index === 0} onClick={() => controls.onMove(id, -1)}
          aria-label={thai ? `เลื่อน ${title} ขึ้น` : `Move ${title} earlier`}>‹</button>
        <button type="button" disabled={index === layout.widgets.length - 1} onClick={() => controls.onMove(id, 1)}
          aria-label={thai ? `เลื่อน ${title} ลง` : `Move ${title} later`}>›</button>
        <button type="button" className="dashboard-widget-resize" onClick={() => controls.onResize(id, nextSize)}
          aria-label={thai ? `เปลี่ยนขนาด ${title} เป็น ${sizeLabels[nextSize]}` : `Resize ${title} to ${sizeLabels[nextSize]}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 4h6v6m0-6-6 6M10 20H4v-6m0 6 6-6" /></svg>
          <span>{columns === undefined ? sizeLabels[size] : `${columns}/${widgetGridColumns}`}</span>
        </button>
        <button type="button" className="dashboard-widget-remove" onClick={() => controls.onRemove(id)}
          aria-label={thai ? `นำ ${title} ออก` : `Remove ${title}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V3h8v3M5 6l1 15h12l1-15M10 10v7m4-7v7" /></svg>
        </button>
      </div>}
    </div>

    <div className="dashboard-widget-body">
      {controls && <details className="dashboard-card-settings">
        <summary>{thai ? 'ตั้งค่าการ์ด' : 'Card settings'}</summary>
        <WidgetAppearanceControls label={definition[language]} language={language} appearance={layout.appearances?.[id] ?? {}}
          format={format} formats={formatsFor(id, layout.customWidgets)}
          onFormatChange={next => controls.onFormatChange(id, next)}
          onChange={next => controls.onAppearanceChange(id, next)} />
      </details>}
      {format === 'value' && <div className="dashboard-kpi-content">
        <div>
          {display}
          {delta !== null && <span className="dashboard-kpi-delta" data-negative={delta < 0}>
            {delta >= 0 ? '+' : ''}{number(delta)}% {thai ? 'เทียบค่าเฉลี่ยล่าสุด' : 'vs recent avg'}
          </span>}
        </div>
        {readings.length > 1 && <DashboardChart fields={definition.fields} label={title} unit={definition.unit}
          mode="line" variant="spark" rows={samples ?? []} language={language} />}
      </div>}
      {(format === 'line' || format === 'bars') && <div className="dashboard-line-content">
        {display}
        <DashboardChart fields={definition.fields} label={title} unit={definition.unit} mode={format}
          variant={format === 'line' ? 'area' : 'standard'} rows={samples ?? []} language={language} />
      </div>}
      {format === 'gauge' && (() => {
        const fixedMax = definition.unit === '%' ? 100 : field === 'ph' ? 14 : undefined;
        const min = fixedMax === undefined ? Math.min(0, ...readings, value ?? 0) : 0;
        const max = fixedMax ?? Math.max(min + 1, ...readings, value ?? min);
        const percent = value === null ? 0 : Math.max(0, Math.min(100, (value - min) / (max - min) * 100));
        return <div className="dashboard-gauge-content">
          <div className="dashboard-gauge">
            <svg viewBox="0 0 160 98" aria-hidden="true">
              <path d="M12 86a68 68 0 0 1 136 0" pathLength="100" />
              {percent > 0 && <path d="M12 86a68 68 0 0 1 136 0" pathLength="100" strokeDasharray={`${percent} 100`} />}
            </svg>
            {display}
          </div>
          <span>{thai ? 'ช่วง' : 'Range'} {number(min)}–{number(max)}</span>
        </div>;
      })()}
      {format === 'twin' && <div className="dashboard-widget-twin">
        {(layout.system ?? 'edi') === 'edi'
          ? <DigitalTwin language={language} embedded />
          : <p>{thai ? 'ยังไม่มีโมเดลสามมิติสำหรับระบบนี้' : 'No 3D model is available for this system.'}</p>}
        <div className="dashboard-twin-reading">{display}</div>
      </div>}
      {format === 'health' && <div className="dashboard-health-grid">
        {[
          [thai ? 'ปั๊มป้อนน้ำ' : 'Feed pump', equipmentStatus(telemetryField(boundRow?.payload, 'pump_status'), thai)],
          [thai ? 'ชุดจ่ายไฟ EDI' : 'EDI rectifier', equipmentStatus(telemetryField(boundRow?.payload, 'rectifier_status'), thai)],
          [thai ? 'วาล์ว' : 'Valve', equipmentStatus(telemetryField(boundRow?.payload, 'valve_status'), thai)],
          ['MQTT', mqttStatus === 'connected' ? (thai ? 'เชื่อมต่อแล้ว' : 'Connected') : (thai ? 'ยังไม่เชื่อมต่อ' : 'Not connected')],
        ].map(([label, status], i) => <div key={label}>
          <strong>{label}</strong><span>{status === '—' ? (thai ? 'ไม่มีข้อมูลสถานะ' : 'Status unavailable') : status}</span>
          {i === 3 && <i data-connected={mqttStatus === 'connected'} aria-hidden="true" />}
        </div>)}
      </div>}
      {(format === 'details' || format === 'summary') && <>
        <p>{row ? `${t(language, 'device')} ${row.device_id} · ${t(language, 'updated')} ${new Date(row.recorded_at).toLocaleString(locale)}` : t(language, 'noSensorData')}</p>
        {format === 'details' && row && <pre>{JSON.stringify(row.payload, null, 2)}</pre>}
      </>}
    </div>
    {controls && <button type="button" className="dashboard-widget-corner" {...handle('resize')} tabIndex={-1}
      title={thai ? 'ลากมุมเพื่อปรับความกว้างและความสูง' : 'Drag corner to change width and height'}
      aria-label={thai ? `ลากมุมเพื่อปรับขนาด ${title}` : `Drag corner to resize ${title}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"
        aria-hidden="true"><path d="m8 19 11-11m-6 11 6-6m-2 6 2-2" /></svg>
    </button>}
  </article>;
}
