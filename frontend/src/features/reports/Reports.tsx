import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api } from '../../shared/api';
import type { ReportMetrics, ReportOverview } from '../../shared/types';
import type { Language } from '../../shared/i18n';
import { catalog, categories } from '../design-mode/catalog';
import { equipmentImages } from '../design-mode/equipmentImages';
import { ReportTrend, reportMetrics } from './ReportTrend';
import './reports.css';

const day = 24 * 60 * 60 * 1000;
type Preset = 'today' | 'week' | 'month' | 'custom';
type Range = { from: Date; to: Date };
type TwinEquipment = 'stack' | 'tank';
type Metric = keyof ReportMetrics;
type Equipment = keyof typeof equipmentImages | 'productionTank' | 'ro1Tank' | 'ro2Tank';
type ReportResult = { range: Range; device: string; data?: ReportOverview };

const equipmentIds: Equipment[] = [
  ...new Set([...categories.edi.equipment, ...categories.air.equipment]),
  'ro1Tank', 'ro2Tank', 'productionTank',
];
const namedTanks = {
  productionTank: { th: 'ถังผลิต EDI 5Q', en: 'EDI Tank 5Q' },
  ro1Tank: { th: 'ถังพัก RO1', en: 'RO1 Buffer Tank' },
  ro2Tank: { th: 'ถังพัก RO2', en: 'RO2 Buffer Tank' },
};
const equipmentMetrics: Partial<Record<Equipment, Metric[]>> = {
  edi: ['resistivity', 'conductivity'],
  productionTank: ['tank_level'],
  tank: ['feed_level'],
  ediTapWater: ['tap_level'],
  ro1Tank: ['ro1_level'],
  ro2Tank: ['ro2_level'],
};
const primaryMetrics: Metric[] = ['flow', 'conductivity', 'resistivity', 'tank_level'];

function equipmentName(id: Equipment, language: Language) {
  return (id in namedTanks ? namedTanks[id as keyof typeof namedTanks] : catalog[id as keyof typeof equipmentImages])[language];
}

function presetRange(preset: Exclude<Preset, 'custom'>): Range {
  const to = new Date();
  const from = new Date(to);
  if (preset === 'today') from.setHours(0, 0, 0, 0);
  else from.setDate(from.getDate() - (preset === 'week' ? 7 : 30));
  return { from, to };
}

function inputDate(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((value, index) => String(value).padStart(index === 0 ? 4 : 2, '0')).join('-');
}

const reportIcons = {
  home: 'm3 10 9-7 9 7v10H3zM9 20v-7h6v7',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5m8-5v5',
  download: 'M12 3v12m-4-4 4 4 4-4M4 15v5h16v-5',
  water: 'M12 3c-3 4-7 7-7 12a7 7 0 0 0 14 0c0-5-4-8-7-12Z',
  flow: 'M4 17a8 8 0 1 1 16 0M12 14l4-4',
  purity: 'M3 12h4l3-8 4 16 3-8h4',
  gap: 'M12 7v6m0 4h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
} as const;

function ReportIcon({ icon }: { icon: keyof typeof reportIcons }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={reportIcons[icon]} /></svg>;
}

function sampleReport(range: Range): ReportOverview {
  const start = range.from.getTime();
  const duration = range.to.getTime() - start;
  const bucketSeconds = Math.max(1, Math.floor(duration / 36000));
  const trend = Array.from({ length: 36 }, (_, index) => ({
    at: new Date(start + index * bucketSeconds * 1000).toISOString(),
    samples: Math.max(1, Math.floor(bucketSeconds / 60)),
    flow: Number((1.85 + .23 * Math.sin(index * .71)).toFixed(2)),
    conductivity: Number((.073 + .009 * Math.cos(index * .48)).toFixed(3)),
    resistivity: Number((16.6 + .65 * Math.sin(index * .4)).toFixed(2)),
    tank_level: Number((67 + 11 * Math.cos(index * .23)).toFixed(1)),
  })).filter(row => Date.parse(row.at) < range.to.getTime());
  const mean = (key: 'flow' | 'conductivity' | 'resistivity' | 'tank_level') =>
    trend.length ? trend.reduce((sum, row) => sum + row[key], 0) / trend.length : null;

  return {
    device_id: 'EDI-DEMO',
    summary: { samples: trend.reduce((total, row) => total + row.samples, 0), flow: mean('flow'), conductivity: mean('conductivity'),
      resistivity: mean('resistivity'), tank_level: mean('tank_level') },
    trend,
    gap_count: 0,
    gaps: [],
    bucket_seconds: bucketSeconds,
  };
}

function exportCsv(report: ReportOverview, sample: boolean) {
  const extraMetrics = (Object.keys(reportMetrics) as Metric[]).filter(key =>
    !primaryMetrics.includes(key) && report.summary[key] != null);
  const csv = [
    ['interval_start_utc', 'samples', 'flow_m3_h', 'conductivity_uS_cm', 'resistivity_MOhm_cm', 'edi_tank_level_pct', ...extraMetrics].join(','),
    ...report.trend.map(row =>
      [new Date(row.at).toISOString(), row.samples, ...[...primaryMetrics, ...extraMetrics].map(key => row[key])].join(',')),
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = sample ? 'faabric-edi-sample.csv' : 'faabric-edi-report.csv';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Reports({ language, onViewEquipment }: {
  language: Language;
  onViewEquipment: (equipment: TwinEquipment) => void;
}) {
  const [device, setDevice] = useState('');
  const [devices, setDevices] = useState<string[]>([]);
  const [sample, setSample] = useState(false);
  const [preset, setPreset] = useState<Preset>('week');
  const [range, setRange] = useState(() => presetRange('week'));
  const [result, setResult] = useState<ReportResult>();
  const [dateError, setDateError] = useState(false);
  const [metric, setMetric] = useState<keyof ReportMetrics>('flow');
  const [selected, setSelected] = useState<Equipment | null>('edi');
  const thai = language === 'th';
  const active = result?.range === range && result.device === device ? result : undefined;
  const demo = useMemo(() => sample ? sampleReport(range) : undefined, [range, sample]);
  const data = sample ? demo : active?.data;
  const selectedMetrics = selected ? equipmentMetrics[selected] ?? [] : [];
  const twinEquipment = selected === 'edi' ? 'stack' : selected === 'productionTank' ? 'tank' : null;
  const chartMetrics = [...new Set<Metric>([...primaryMetrics, ...selectedMetrics,
    ...Object.keys(reportMetrics).filter(key => data?.summary[key as Metric] != null) as Metric[]])];
  const currentMetric = chartMetrics.includes(metric) ? metric : 'flow';
  const definition = reportMetrics[currentMetric];
  const numbers = new Intl.NumberFormat(thai ? 'th-TH' : 'en-GB', { maximumFractionDigits: 3 });
  const dates = new Intl.DateTimeFormat(thai ? 'th-TH' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' });

  useEffect(() => {
    const controller = new AbortController();
    api.reportOverview(range.from.toISOString(), range.to.toISOString(), controller.signal, device)
      .then(data => {
        if (controller.signal.aborted) return;
        setResult({ range, device, data });
        setDevices(data.devices ?? (data.device_id ? [data.device_id] : []));
      })
      .catch(() => { if (!controller.signal.aborted) setResult({ range, device }); });
    return () => controller.abort();
  }, [range, device]);

  function applyDates(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = new FormData(event.currentTarget);
    const from = new Date(input.get('from') + 'T00:00:00');
    const to = new Date(input.get('to') + 'T00:00:00');
    to.setDate(to.getDate() + 1);
    const duration = to.getTime() - from.getTime();
    if (!(duration > 0 && duration <= 31 * day + 2 * 3600000)) {
      setDateError(true);
      return;
    }
    setDateError(false);
    setRange({ from, to });
  }

  function metricValue(key: keyof ReportMetrics) {
    const value = data?.summary[key];
    return value == null ? '—' : [numbers.format(value), reportMetrics[key].unit].filter(Boolean).join(' ');
  }

  const stats = data?.metric_stats?.[currentMetric];
  const formatStat = (value: number | null | undefined) =>
    value == null ? '—' : [numbers.format(value), definition.unit].filter(Boolean).join(' ');
  const values = sample ? data?.trend.flatMap(row => row[currentMetric] ?? []) ?? [] : [];
  const min = stats?.min ?? (values.length ? Math.min(...values) : null);
  const max = stats?.max ?? (values.length ? Math.max(...values) : null);
  const level = data?.summary.tank_level;
  const systemName = thai ? 'ระบบน้ำ EDI' : 'EDI Water System';
  const cards = [
    { icon: 'water', category: thai ? 'การผลิต' : 'Production', title: thai ? 'ปริมาณน้ำผลิตรวม' : 'Water produced', value: '—',
      detail: thai ? 'ต้องใช้ค่าจากมิเตอร์น้ำผลิตสะสม' : 'Requires a product water totalizer.' },
    { icon: 'flow', category: thai ? 'การไหล' : 'Hydraulics', title: thai ? 'อัตราการไหลเฉลี่ย' : 'Avg. flow', value: metricValue('flow'),
      detail: thai ? 'อัตราการไหลของน้ำผลิต (m³/h)' : 'Permeate outlet flow rate (m³/h)' },
    { icon: 'purity', category: thai ? 'ความบริสุทธิ์ของน้ำ' : 'Water purity', title: thai ? 'ความต้านทานจำเพาะ EDI เฉลี่ย' : 'Avg. EDI resistivity',
      value: metricValue('resistivity'), detail: thai ? 'เป้าหมายคุณภาพ ≥ 15.0 MΩ·cm' : 'Target quality ≥ 15.0 MΩ·cm' },
    { icon: 'gap', category: thai ? 'สถานะข้อมูล' : 'Telemetry health', title: thai ? 'ช่วงข้อมูลขาดหาย' : 'Data gaps',
      value: data && data.summary.samples > 1 ? numbers.format(data.gap_count) : '—',
      detail: thai ? 'ช่วงที่ไม่มีข้อมูลอย่างน้อย 15 นาที' : 'Intervals ≥ 15 min without packets' },
  ] as const;

  return <section className="reports" aria-label={thai ? 'รายงานระบบน้ำ EDI' : 'EDI Water System reports'}>
    <header className="reports-heading">
      <div className="reports-location"><ReportIcon icon="home" />{thai ? 'ข้อมูลโรงงาน' : 'Plant Telemetry'}
        <span aria-hidden="true">/</span><span className="reports-system">{systemName}</span>
      </div>
      <div className="reports-title"><h1>{thai ? 'รายงาน' : 'Reports'}</h1><p>{systemName}</p></div>
      <div className="reports-date-badge"><ReportIcon icon="calendar" /><span>{dates.format(range.from)} – {dates.format(range.to)}</span></div>
      <div className="reports-actions">
        <div className="reports-sources" role="group" aria-label={thai ? 'แหล่งข้อมูล' : 'Telemetry source'}>
          <button type="button" aria-pressed={!sample} onClick={() => setSample(false)}>
            {active?.data?.summary.samples === 0
              ? (thai ? 'ข้อมูลจริง (ยังไม่มีข้อมูล)' : 'Empty State (Current)')
              : (thai ? 'ข้อมูลจริง' : 'Current Telemetry')}
          </button>
          <button type="button" className="reports-sample" aria-pressed={sample} onClick={() => setSample(true)}>
            {thai ? 'ข้อมูลตัวอย่าง' : 'Sample Telemetry'}
          </button>
        </div>
        <select aria-label={thai ? 'ช่วงเวลา' : 'Report period'} value={preset} onChange={event => {
          const next = event.currentTarget.value as Preset;
          setPreset(next);
          setDateError(false);
          if (next !== 'custom') setRange(presetRange(next));
        }}>
          <option value="today">{thai ? 'วันนี้' : 'Today'}</option>
          <option value="week">{thai ? '7 วันล่าสุด' : 'Last 7 days'}</option>
          <option value="month">{thai ? '30 วันล่าสุด' : 'Last 30 days'}</option>
          <option value="custom">{thai ? 'กำหนดเอง' : 'Custom dates'}</option>
        </select>
        {!sample && (devices.length > 0 || device) && <select
          aria-label={thai ? 'อุปกรณ์ส่งข้อมูล MQTT' : 'MQTT device'}
          value={device} onChange={event => setDevice(event.currentTarget.value)}>
          <option value="">{thai ? 'อุปกรณ์ MQTT ล่าสุด' : 'Latest MQTT device'}</option>
          {[...new Set([...devices, ...(device ? [device] : [])])].map(id => <option key={id} value={id}>{id}</option>)}
        </select>}
        <button className="reports-primary" type="button" disabled={!data?.trend.length}
          onClick={() => { if (data) exportCsv(data, sample); }}><ReportIcon icon="download" />{thai ? 'ดาวน์โหลด CSV' : 'Export CSV'}</button>
      </div>
    </header>
    {preset === 'custom' && <form className="reports-dates" onSubmit={applyDates}>
      <label>{thai ? 'จากวันที่' : 'From'}<input type="date" name="from" required defaultValue={inputDate(range.from)} /></label>
      <label>{thai ? 'ถึงวันที่' : 'To'}<input type="date" name="to" required defaultValue={inputDate(new Date(range.to.getTime() - 1))} /></label>
      <button type="submit">{thai ? 'แสดงรายงาน' : 'Apply dates'}</button>
      {dateError && <span role="alert">{thai ? 'เลือกช่วงวันที่ไม่เกิน 31 วัน' : 'Select a valid range of up to 31 days.'}</span>}
    </form>}
    {sample ? <p className="reports-context" role="status">{thai ? 'กำลังแสดงข้อมูลตัวอย่าง' : 'Showing sample telemetry'}</p>
      : !active ? <p className="reports-context" role="status">{thai ? 'กำลังโหลดรายงาน…' : 'Loading report…'}</p>
      : !data ? <div className="reports-context">
        <span role="alert">{thai ? 'โหลดรายงานไม่ได้ กรุณาตรวจสอบ Backend' : 'Could not load the report. Check the backend connection.'}</span>
        <button type="button" onClick={() => setRange({ ...range })}>{thai ? 'ลองใหม่' : 'Retry'}</button>
      </div>
      : data.device_id && <p className="reports-context">{data.device_id} · {numbers.format(data.summary.samples)} {thai ? 'รายการ' : 'readings'}</p>}
    <div className="reports-summary">
      {cards.map(card => <article className="reports-panel reports-kpi" data-metric={card.icon} key={card.icon}>
        <div className="reports-kpi-heading">
          <div><p>{card.category}</p><h2>{card.title}</h2></div>
          <span className="reports-kpi-icon"><ReportIcon icon={card.icon} /></span>
        </div>
        <strong>{card.value}</strong>
        <small>{card.detail}</small>
      </article>)}
    </div>
    <div className="reports-workspace">
      <div className="reports-main">
        <section className="reports-panel reports-trends" aria-labelledby="report-trends-title">
          <div className="reports-section-heading">
            <div><h2 id="report-trends-title">{thai ? 'กราฟเซนเซอร์ย้อนหลัง' : 'Sensor trends'}</h2>
              <p className="reports-muted">{thai ? 'ข้อมูลเซนเซอร์ตามช่วงเวลาที่เลือก' : 'Time-series telemetry across selected reporting window'}</p></div>
            <div className="reports-metrics reports-trend-tabs" role="group" aria-label={thai ? 'ค่าเซนเซอร์' : 'Sensor metrics'}>
              {chartMetrics.map(key => <button type="button" key={key} aria-pressed={currentMetric === key} onClick={() => setMetric(key)}>
                {reportMetrics[key][language]}</button>)}
            </div>
          </div>
          <dl className="reports-trend-stats">
            <div><dt>{thai ? 'ต่ำสุด' : 'Minimum'}</dt><dd>{formatStat(min)}</dd></div>
            <div><dt>{thai ? 'เฉลี่ยในช่วงที่เลือก' : 'Period average'}</dt><dd>{metricValue(currentMetric)}</dd></div>
            <div><dt>{thai ? 'สูงสุด' : 'Peak'}</dt><dd>{formatStat(max)}</dd></div>
          </dl>
          {data && <ReportTrend trend={data.trend} bucketSeconds={data.bucket_seconds} from={range.from} to={range.to} metric={currentMetric} language={language} />}
        </section>
        <section className="reports-panel" aria-labelledby="report-events-title">
          <div className="reports-section-heading">
            <div><h2 id="report-events-title">{thai ? 'เหตุการณ์ข้อมูล' : 'Data events'}</h2>
              <p className="reports-muted">{thai ? 'แสดงช่วงที่ขาดข้อมูลอย่างน้อย 15 นาที ระหว่างข้อมูลสองรายการที่ได้รับ' : 'Shows gaps of at least 15 minutes between consecutive received readings.'}</p></div>
            {!!data?.gap_count && <span className="reports-event-badge">{numbers.format(data.gap_count)} {thai ? 'ช่วงขาดข้อมูล' : 'gaps detected'}</span>}
          </div>
          {data?.gaps.length ? <>
            <div className="reports-table-wrap"><table><thead><tr>
              <th scope="col">{thai ? 'ข้อมูลล่าสุดก่อนขาดช่วง' : 'Gap start'}</th>
              <th scope="col">{thai ? 'รับข้อมูลอีกครั้ง' : 'Resumed at'}</th>
              <th scope="col">{thai ? 'ห่างกัน' : 'Duration'}</th>
              <th scope="col">{thai ? 'สถานะ' : 'Status'}</th>
            </tr></thead><tbody>{data.gaps.map(gap => <tr key={gap.end_at}>
              <td>{dates.format(new Date(gap.start_at))}</td>
              <td>{dates.format(new Date(gap.end_at))}</td>
              <td>{numbers.format(Math.floor((Date.parse(gap.end_at) - Date.parse(gap.start_at)) / 60000))} {thai ? 'นาที' : 'min'}</td>
              <td><span className="reports-event-badge">{thai ? 'รับข้อมูลแล้ว' : 'Recovered'}</span></td>
            </tr>)}</tbody></table></div>
            {data.gap_count > data.gaps.length && <p className="reports-muted">
              {thai ? 'แสดง 50 ช่วงล่าสุด' : 'Showing the 50 most recent gaps.'}
            </p>}
          </> : data && <p className="reports-empty">
            {data.summary.samples > 1
              ? (thai ? 'ไม่พบช่วงข้อมูลขาดหายตามเกณฑ์' : 'No gaps met the reporting threshold.')
              : (thai ? 'ข้อมูลไม่เพียงพอสำหรับตรวจช่วงที่ขาดหาย' : 'There are too few readings to check for gaps.')}
          </p>}
        </section>
      </div>
      <section className="reports-panel reports-equipment" aria-labelledby="report-equipment-title">
        <div className="reports-equipment-heading">
          <div><h2 id="report-equipment-title">{thai ? 'อุปกรณ์ในระบบ' : 'Equipment details'}</h2>
            <p className="reports-muted">{thai ? 'รายละเอียดอุปกรณ์และค่าเฉลี่ยของช่วงที่เลือก' : 'Asset details and period averages'}</p></div>
          {selected && <button type="button" className="reports-close" aria-label={thai ? 'ปิดรายละเอียดอุปกรณ์' : 'Close equipment details'}
            onClick={() => setSelected(null)}>×</button>}
        </div>
        <div className="reports-equipment-picks" role="group" aria-label={thai ? 'เลือกอุปกรณ์' : 'Select equipment'}>
          {equipmentIds.map(id => <button type="button" key={id} aria-pressed={selected === id} onClick={() => setSelected(id)}>
            {equipmentName(id, language)}</button>)}
        </div>
        {selected && <>
          <div className="reports-equipment-preview">
            <span>{equipmentName(selected, language)}</span>
            <img src={selected in namedTanks ? equipmentImages.tank : equipmentImages[selected as keyof typeof equipmentImages]} alt="" />
          </div>
          {selected === 'productionTank' && <p className="reports-muted">{thai ? 'ความจุถังผลิต 5,000 ลิตร' : 'Product water tank capacity: 5,000 L'}</p>}
          <h3>{thai ? 'ค่าเฉลี่ยในช่วงที่เลือก' : 'Averages for selected period'}</h3>
          {selectedMetrics.length ? <dl>
            {selectedMetrics.map(key => <div key={key}><dt>{reportMetrics[key][language]}</dt><dd>{metricValue(key)}</dd></div>)}
            {selected === 'productionTank' && <div>
              <dt>{thai ? 'ปริมาตรน้ำในถังโดยประมาณ' : 'Estimated stored volume'}</dt>
              <dd>{level != null && level >= 0 && level <= 100 ? numbers.format(level * 50) + ' L' : '—'}</dd>
            </div>}
          </dl> : <p className="reports-muted">{thai ? 'ยังไม่มีการผูกฟิลด์ MQTT กับอุปกรณ์นี้' : 'No MQTT field is mapped to this asset yet.'}</p>}
          {twinEquipment && <button type="button" className="reports-view" onClick={() => onViewEquipment(twinEquipment)}>
            {thai ? 'ดูใน 3D' : 'View in 3D'} <span aria-hidden="true">↗</span>
          </button>}
        </>}
      </section>
    </div>
  </section>;
}
