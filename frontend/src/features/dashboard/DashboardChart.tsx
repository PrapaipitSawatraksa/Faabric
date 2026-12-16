import { useId } from 'react';
import type { Language } from '../../shared/i18n';
import { telemetryField } from '../../shared/telemetryPayload';
import type { TelemetryRow } from '../../shared/types';

export function reading(payload: TelemetryRow['payload'] | undefined, fields: readonly string[]): number | null {
  for (const key of fields) {
    const input = telemetryField(payload, key);
    const value = typeof input === 'string' && input.trim() ? Number(input) : input;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return null;
}

export function DashboardChart({ fields, label, unit, mode, rows, language, variant = 'standard' }: {
  fields: readonly string[];
  label: string;
  unit: string;
  mode: 'line' | 'bars';
  variant?: 'standard' | 'spark' | 'area';
  rows: TelemetryRow[];
  language: Language;
}) {
  const gradient = useId();
  const thai = language === 'th';
  const locale = thai ? 'th-TH' : 'en-GB';
  const samples = [...rows].reverse().map(row => ({
    time: Date.parse(row.recorded_at),
    value: reading(row.payload, fields),
  })).filter(sample => Number.isFinite(sample.time));
  const values = samples.flatMap(sample => sample.value === null ? [] : [sample.value]);
  if (!values.length) return <p className="dashboard-note">{thai ? 'ยังไม่มีข้อมูลย้อนหลังของวิดเจ็ตนี้' : 'No recent readings for this widget.'}</p>;

  const min = Math.min(...values, ...(mode === 'bars' ? [0] : []));
  const max = Math.max(...values, ...(mode === 'bars' ? [0] : []));
  const lower = min === max ? min - 1 : min;
  const upper = min === max ? max + 1 : max;
  const left = variant === 'standard' ? 52 : 2;
  const right = 406;
  const top = 12;
  const bottom = 116;
  const start = samples[0].time;
  const end = samples[samples.length - 1].time;
  const step = (right - left) / samples.length;
  const x = (time: number, index: number) => mode === 'bars' || end === start
    ? left + step * (index + 0.5)
    : left + (right - left) * (time - start) / (end - start);
  const y = (value: number) => bottom - (bottom - top) * (value - lower) / (upper - lower);
  const number = new Intl.NumberFormat(locale, { maximumSignificantDigits: 3 });
  const time = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const line = samples.map((sample, index) => sample.value === null ? ''
    : (index === 0 || samples[index - 1].value === null ? 'M' : 'L') + x(sample.time, index) + ',' + y(sample.value)).join(' ');
  const area = samples.map((sample, index) => {
    if (sample.value === null) return '';
    const position = x(sample.time, index);
    const point = `L${position},${y(sample.value)}`;
    const starts = index === 0 || samples[index - 1].value === null;
    const ends = index === samples.length - 1 || samples[index + 1].value === null;
    return (starts ? `M${position},${bottom}` : '') + point + (ends ? `L${position},${bottom}Z` : '');
  }).join(' ');
  return <figure className="dashboard-chart" data-variant={variant}>
    <svg viewBox="0 0 418 128" role="img" aria-label={label + (unit ? ' · ' + unit : '')}>
      {variant === 'area' && <defs><linearGradient id={gradient} x2="0" y2="1" gradientUnits="objectBoundingBox">
        <stop offset="0%" stopColor="currentColor" stopOpacity=".28" /><stop offset="100%" stopColor="currentColor" stopOpacity="0" />
      </linearGradient></defs>}
      {variant !== 'spark' && [lower, (lower + upper) / 2, upper].map(value => <g key={value}>
        <line x1={left} x2={right} y1={y(value)} y2={y(value)} />
        {variant === 'standard' && <text x={left - 6} y={y(value)} dy=".35em" textAnchor="end">{number.format(value)}</text>}
      </g>)}
      {variant === 'area' && <path className="dashboard-chart-area" d={area} style={{ fill: `url(#${gradient})` }} />}
      {mode === 'line' && <path d={line} />}
      {(variant === 'standard' || values.length === 1) && samples.map((sample, index) => {
        if (sample.value === null) return null;
        const title = <title>{time.format(sample.time)} · {number.format(sample.value)} {unit}</title>;
        const position = x(sample.time, index);
        const height = y(sample.value);
        const barWidth = Math.min(step * 0.72, 24);
        return mode === 'line'
          ? <circle key={index} cx={position} cy={height} r="3">{title}</circle>
          : <rect key={index} x={position - barWidth / 2} width={barWidth}
            y={Math.min(height, y(0))} height={Math.max(1, Math.abs(height - y(0)))} rx="2">{title}</rect>;
      })}
    </svg>
    {variant !== 'spark' && <figcaption>{time.format(start)}{end !== start && ' – ' + time.format(end)}</figcaption>}
  </figure>;
}
