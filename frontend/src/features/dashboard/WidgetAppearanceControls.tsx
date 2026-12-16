import type { CSSProperties } from 'react';
import type { Language } from '../../shared/i18n';
import {
  widgetFormats, widgetSizes, widgetTitleLimit,
  type WidgetAppearance, type WidgetFormat, type WidgetSize,
} from './dashboardLayouts';

const palette = [
  { color: '#0891b2', th: 'ฟ้า', en: 'Cyan' },
  { color: '#2563eb', th: 'น้ำเงิน', en: 'Blue' },
  { color: '#059669', th: 'เขียว', en: 'Green' },
  { color: '#d97706', th: 'ส้ม', en: 'Orange' },
  { color: '#9333ea', th: 'ม่วง', en: 'Purple' },
  { color: '#db2777', th: 'ชมพู', en: 'Pink' },
];

const sizeOptions: { key: WidgetSize | undefined; label: string }[] = [
  { key: undefined, label: 'Auto' },
  { key: 'small', label: '1×1' },
  { key: 'full', label: '2×1' },
  { key: 'large', label: '2×2' },
];

export function WidgetAppearanceControls({ label, language, appearance, format, formats, onFormatChange, onChange }: {
  label: string;
  language: Language;
  appearance: WidgetAppearance;
  format: WidgetFormat;
  formats: readonly WidgetFormat[];
  onFormatChange: (format: WidgetFormat) => void;
  onChange: (appearance: WidgetAppearance) => void;
}) {
  const thai = language === 'th';
  const sizes = appearance.size === 'medium'
    ? [...sizeOptions, { key: 'medium' as const, label: widgetSizes.medium[language] }]
    : sizeOptions;

  return <div className="dashboard-appearance">
    <div className="dashboard-appearance-row">
      <label>
        <span>{thai ? 'รูปแบบแสดงผล' : 'Display type'}</span>
        <select value={format} onChange={event => {
          const next = formats.find(option => option === event.currentTarget.value);
          if (next) onFormatChange(next);
        }}>
          {formats.map(option => <option key={option} value={option}>{widgetFormats[option][language]}</option>)}
        </select>
      </label>
      <div className="dashboard-size-control">
        <span>{thai ? 'ขนาดการ์ด' : 'Card size'}</span>
        <div className="dashboard-size-options" role="group" aria-label={`${thai ? 'ขนาดการ์ด' : 'Card size'} · ${label}`}>
          {sizes.map(({ key, label: sizeLabel }) => <button type="button" key={key ?? 'auto'}
            aria-pressed={appearance.size === key && appearance.columns === undefined && appearance.height === undefined}
            onClick={() => onChange({ ...appearance, size: key, columns: undefined, height: undefined })}>
            {key === undefined && thai ? 'อัตโนมัติ' : sizeLabel}
          </button>)}
        </div>
      </div>
    </div>
    <label>
      <span>{thai ? 'ชื่อบนการ์ด' : 'Card title'}</span>
      <input type="text" aria-label={`${thai ? 'ชื่อบนการ์ด' : 'Card title'} · ${label}`}
        value={appearance.title ?? ''} placeholder={label} maxLength={widgetTitleLimit}
        onChange={event => onChange({ ...appearance, title: event.currentTarget.value })} />
    </label>
    <div className="dashboard-color-group" role="group" aria-label={`${thai ? 'สีการ์ด' : 'Accent color'} · ${label}`}>
      <div className="dashboard-color-heading">
        <span>{thai ? 'สีการ์ด' : 'Accent color'}</span>
        <small>{appearance.color?.toUpperCase() ?? (thai ? 'ตามธีม' : 'Theme')}</small>
      </div>
      <div className="dashboard-color-row">
        <div className="dashboard-swatches">
          {palette.map(({ color, ...name }) => <button key={color} type="button" className="dashboard-swatch"
            style={{ '--widget-picker-color': color } as CSSProperties}
            title={name[language]} aria-label={name[language]} aria-pressed={appearance.color === color}
            onClick={() => onChange({ ...appearance, color })} />)}
        </div>
        <div className="dashboard-color-actions">
          <label>
            <input type="color" value={appearance.color ?? palette[0].color}
              aria-label={`${thai ? 'เลือกสีเอง' : 'Custom color'} · ${label}`}
              onChange={event => onChange({ ...appearance, color: event.currentTarget.value })} />
            <span>{thai ? 'เลือกสีเอง' : 'Custom'}</span>
          </label>
          <button type="button" disabled={!appearance.color}
            onClick={() => onChange({ ...appearance, color: undefined })}>{thai ? 'ตามธีม' : 'Theme'}</button>
        </div>
      </div>
    </div>
  </div>;
}
