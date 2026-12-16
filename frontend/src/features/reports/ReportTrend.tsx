import { useId } from 'react';
import type { Language } from '../../shared/i18n';
import type { ReportMetrics, ReportOverview } from '../../shared/types';

export const reportMetrics = {
  flow: { th: 'อัตราการไหล', en: 'Flow', unit: 'm³/h' },
  conductivity: { th: 'ค่าการนำไฟฟ้า', en: 'Conductivity', unit: 'µS/cm' },
  resistivity: { th: 'ความต้านทานจำเพาะ EDI', en: 'EDI resistivity', unit: 'MΩ·cm' },
  feed_level: { th: 'ระดับถังน้ำเข้า', en: 'Feed tank level', unit: '%' },
  tap_level: { th: 'ระดับถัง EDI Tap Water', en: 'EDI Tap Water level', unit: '%' },
  ro1_level: { th: 'ระดับถัง RO1', en: 'RO1 tank level', unit: '%' },
  ro2_level: { th: 'ระดับถัง RO2', en: 'RO2 tank level', unit: '%' },
  ph: { th: 'pH', en: 'pH', unit: '' },
  velocity: { th: 'ความเร็วการไหล', en: 'Flow velocity', unit: '' },
  tank_level: { th: 'ระดับถัง EDI', en: 'EDI tank level', unit: '%' },
} satisfies Record<keyof ReportMetrics, { th: string; en: string; unit: string }>;

export function ReportTrend({ trend, bucketSeconds, from, to, metric, language }: {
  trend: ReportOverview['trend'];
  bucketSeconds: number;
  from: Date;
  to: Date;
  metric: keyof ReportMetrics;
  language: Language;
}) {
  const gradient = useId();
  const series = trend.flatMap(row => {
    const value = row[metric];
    return value == null ? [] : [{ at: new Date(row.at).getTime(), value }];
  });
  if (!series.length) return <p className="reports-empty">
    {language === 'th' ? 'ไม่มีข้อมูลของค่านี้ในช่วงที่เลือก' : 'No readings for this metric in the selected period.'}
  </p>;

  const locale = language === 'th' ? 'th-TH' : 'en-GB';
  const definition = reportMetrics[metric];
  const values = series.map(point => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const padding = max === min ? Math.max(Math.abs(min) * 0.05, 0.01) : (max - min) * 0.12;
  const lower = Math.max(min >= 0 ? 0 : -Infinity, min - padding);
  const upper = metric === 'tank_level' && max <= 100 ? Math.min(100, max + padding) : max + padding;
  const start = from.getTime();
  const duration = to.getTime() - start;
  const width = 760;
  const left = 62;
  const right = 706;
  const top = 14;
  const bottom = 216;
  const toX = (time: number) => left + (right - left) * Math.max(0, (time - start) / duration);
  const toY = (value: number) => bottom - (bottom - top) * (value - lower) / (upper - lower);
  const segments: (typeof series)[] = [];
  for (const point of series) {
    const segment = segments.at(-1);
    if (!segment || point.at - segment.at(-1)!.at > bucketSeconds * 1000) segments.push([point]);
    else segment.push(point);
  }
  const lines = segments.map(segment => segment.map(({ at, value }, index) =>
    (index === 0 ? 'M' : 'L') + toX(at) + ',' + toY(value),
  ).join(' '));
  const number = new Intl.NumberFormat(locale, { maximumSignificantDigits: 4 });
  const date = new Intl.DateTimeFormat(locale, duration <= 30 * 3600000
    ? { hour: '2-digit', minute: '2-digit' }
    : { day: '2-digit', month: '2-digit' });
  const exactDate = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  return <figure className="reports-chart">
    <svg viewBox={`0 0 ${width} 248`} role="img" aria-label={`${definition[language]} · ${definition.unit}`}>
      <defs><linearGradient id={gradient} x2="0" y2="1">
        <stop stopColor="var(--report-teal)" stopOpacity=".23" />
        <stop offset="100%" stopColor="var(--report-teal)" stopOpacity="0" />
      </linearGradient></defs>
      {Array.from({ length: 5 }, (_, index) => {
        const value = lower + (upper - lower) * index / 4;
        const y = toY(value);
        return <g key={index}>
          <line x1={left} x2={right} y1={y} y2={y} />
          <text x={left - 9} y={y} dy=".33em" textAnchor="end">{number.format(value)}</text>
        </g>;
      })}
      {Array.from({ length: 5 }, (_, index) => {
        const time = start + duration * index / 4;
        const x = toX(time);
        return <g key={index}>
          <text x={x} y={bottom + 23} textAnchor="middle">{date.format(time)}</text>
        </g>;
      })}
      {segments.map((segment, index) => <g key={segment[0].at}>
        {segment.length > 1 && <path className="reports-chart-area" fill={`url(#${gradient})`}
          d={lines[index] + ' L' + toX(segment.at(-1)!.at) + ',' + bottom + ' L' + toX(segment[0].at) + ',' + bottom + ' Z'} />}
        <path d={lines[index]} />
      </g>)}
      {series.map(({ at, value }) => <circle key={at} cx={toX(at)} cy={toY(value)} r={series.length > 100 ? 1.7 : 3}>
        <title>{exactDate.format(Math.max(start, at))} · {number.format(value)} {definition.unit}</title>
      </circle>)}
    </svg>
  </figure>;
}
