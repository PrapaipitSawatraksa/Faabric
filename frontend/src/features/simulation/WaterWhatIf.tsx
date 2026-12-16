import { useId, useState } from 'react';
import type { Language } from '../../shared/i18n';
import { reserveThreshold, simulateWaterBalance, type WaterScenario } from './waterBalance';
import { WaterSimulationPlayback } from './WaterSimulationPlayback';
import { initialScenario, type WaterPlayback } from './useWaterPlayback';
import './water-what-if.css';

const inputs = [
  { key: 'capacity', th: 'ความจุถัง', en: 'Tank Capacity', unit: 'm³', min: 0.001, limit: 1000000, scale: 25, step: 0.1 },
  { key: 'startPercent', th: 'ระดับน้ำเริ่มต้น', en: 'Starting Level', unit: '%', min: 0, limit: 100, scale: 100, step: 1 },
  { key: 'inflow', th: 'อัตราน้ำเข้า', en: 'Inflow Rate', unit: 'm³/h', min: 0, limit: 1000000, scale: 5, step: 0.1 },
  { key: 'demand', th: 'ความต้องการใช้น้ำ', en: 'Plant Water Demand', unit: 'm³/h', min: 0, limit: 1000000, scale: 5, step: 0.1 },
  { key: 'hours', th: 'ช่วงเวลาจำลอง', en: 'Simulation Horizon', unit: 'h', min: 0.001, limit: 8760, scale: 60, step: 0.5 },
] as const;

const presets = [
  { th: 'เดินระบบปกติ', en: 'Normal Run', on: true, inflow: initialScenario.inflow, demand: initialScenario.demand },
  { th: 'น้ำเข้าหยุดจ่าย', en: 'Supply Outage', on: false, inflow: initialScenario.inflow, demand: initialScenario.demand },
  { th: 'ใช้น้ำสูงสุด', en: 'Peak Surge', on: true, inflow: initialScenario.inflow, demand: 1.4 },
] as const;

export function WaterWhatIf({ language, playback, baseline, clearBaseline }: {
  language: Language;
  playback: WaterPlayback;
  baseline: WaterScenario | null;
  clearBaseline: () => void;
}) {
  const id = useId();
  const { scenario, sample, elapsed, progress } = playback;
  const [supplyOn, setSupplyOn] = useState(scenario.inflow > 0);
  const [configuredInflow, setConfiguredInflow] = useState(scenario.inflow || initialScenario.inflow);
  const [draft, setDraft] = useState<{ key: keyof WaterScenario; value: string } | null>(null);
  const thai = language === 'th';
  const format = new Intl.NumberFormat(thai ? 'th-TH' : 'en', { maximumFractionDigits: 3 });
  const forecast = simulateWaterBalance(scenario, playback.receiverCapacity, playback.transferBlocked);
  const result = playback.valveChanges.length ? (() => {
    const end = playback.sampleAt(scenario.hours);
    const times = new Set([
      ...Array.from({ length: 121 }, (_, index) => scenario.hours * index / 120),
      ...playback.valveChanges.map(change => change.hour),
    ]);
    const points = [...times].sort((a, b) => a - b).map(hour => ({ hour, volume: playback.sampleAt(hour).volume }));
    const emptyAt = points.find(point => point.volume <= 1e-8)?.hour ?? null;
    return { ...forecast, end: end.volume, unmet: end.unmet, overflow: end.overflow,
      emptyAt, emptyTime: emptyAt, fullAt: points.find(point => point.volume >= scenario.capacity - 1e-8)?.hour ?? null, points };
  })() : forecast;
  const baselineResult = baseline ? simulateWaterBalance({ ...baseline, hours: scenario.hours }, playback.receiverCapacity, playback.transferBlocked) : null;
  const selectedPreset = presets.findIndex(preset => preset.on === supplyOn
    && preset.inflow === configuredInflow && preset.demand === scenario.demand);
  const capacity = Math.max(scenario.capacity, baseline?.capacity ?? 0);
  const left = 60;
  const right = 592;
  const top = 20;
  const bottom = 232;
  const x = (fraction: number) => left + fraction * (right - left);
  const y = (volume: number) => bottom - volume / capacity * (bottom - top);
  const plot = (points: typeof result.points) => points.map(point => `${x(point.hour / scenario.hours)},${y(point.volume)}`).join(' ');
  const line = plot(result.points);
  const threshold = y(scenario.capacity * reserveThreshold);
  const demandVolume = scenario.demand * scenario.hours;
  const fulfilled = demandVolume > 0 ? 100 * Math.max(0, 1 - result.unmet / demandVolume) : 100;
  const net = scenario.inflow - (playback.transferBlocked ? 0 : scenario.demand);

  const volumeLabel = (value: number) => format.format(value) + ' m³';
  const timeLabel = (value: number | null) => value === null ? '—' : format.format(Math.round(value * 10) / 10) + ' h';
  const cards = [
    { title: thai ? 'น้ำเหลือเมื่อจบ' : 'Reserve at End', value: volumeLabel(result.end), reference: baselineResult && volumeLabel(baselineResult.end),
      note: thai ? `${format.format(result.end / scenario.capacity * 100)}% ของความจุ ${volumeLabel(scenario.capacity)}` : `${format.format(result.end / scenario.capacity * 100)}% of ${volumeLabel(scenario.capacity)} capacity` },
    { title: thai ? 'เวลาจนถังว่าง' : 'Time Until Empty', value: timeLabel(result.emptyTime), reference: baselineResult && timeLabel(baselineResult.emptyTime),
      note: result.emptyAt === null ? (thai ? 'น้ำไม่หมดในช่วงจำลอง' : 'Water remains throughout the run') : (thai ? 'ถังว่างในช่วงจำลอง' : 'Tank empties during this run') },
    { title: thai ? 'ปริมาณน้ำที่จ่ายไม่พอ' : 'Unmet Demand', value: volumeLabel(result.unmet), reference: baselineResult && volumeLabel(baselineResult.unmet),
      note: thai ? `จ่ายได้ ${format.format(fulfilled)}% ของความต้องการ` : `${format.format(fulfilled)}% demand fulfilled` },
    { title: thai ? 'น้ำล้นถัง' : 'Tank Overflow', value: volumeLabel(result.overflow), reference: baselineResult && volumeLabel(baselineResult.overflow),
      note: result.overflow > 0 ? (thai ? 'มีน้ำเกินความจุถัง' : 'Tank capacity exceeded') : (thai ? 'ไม่มีน้ำล้น' : 'No spill detected') },
  ];

  function updateField(key: keyof WaterScenario, value: number) {
    if (key === 'inflow') setConfiguredInflow(value);
    if (scenario[key] !== value) playback.run({ ...scenario, [key]: value });
  }

  function applyPreset(preset: typeof presets[number]) {
    setDraft(null);
    setSupplyOn(preset.on);
    setConfiguredInflow(preset.inflow);
    playback.run({ ...scenario, inflow: preset.on ? preset.inflow : 0, demand: preset.demand });
  }

  return <section id="water-what-if" className="simulation-workspace" aria-labelledby={id + '-title'}>
    <div className="card simulation-parameters">
      <header className="simulation-card-header simulation-parameter-header">
        <div>
          <h2 id={id + '-title'}>{thai ? 'พารามิเตอร์ What-If' : 'What-If Parameters'}</h2>
          <p>{thai ? 'เลื่อนแถบเพื่อคำนวณผลทันที' : 'Adjust sliders for instant recalculation'}</p>
        </div>
        <button type="button" className="simulation-text-button" onClick={() => {
          setDraft(null);
          setSupplyOn(true);
          setConfiguredInflow(initialScenario.inflow);
          playback.run(playback.defaults);
        }}>{thai ? 'คืนค่าเริ่มต้น' : 'Reset'}</button>
      </header>
      <div className="simulation-presets">
        <h3>{thai ? 'สถานการณ์สำเร็จรูป' : 'Quick Scenario Presets'}</h3>
        <div role="group" aria-label={thai ? 'สถานการณ์สำเร็จรูป' : 'Quick scenario presets'}>
          {presets.map((preset, index) => <button type="button" key={preset.en} aria-pressed={index === selectedPreset}
            onClick={() => applyPreset(preset)}>{preset[language]}</button>)}
        </div>
      </div>
      <label className="simulation-supply">
        <span>
          <strong>{thai ? 'วาล์วจ่ายน้ำเข้า RO' : 'RO Feed Water Supply Valve'}</strong>
          <small>{supplyOn ? (thai ? 'เปิดจ่ายน้ำเข้า' : 'Active inflow enabled') : (thai ? 'หยุดจ่ายน้ำเข้า' : 'Inflow disabled')}</small>
        </span>
        <input type="checkbox" role="switch" checked={supplyOn}
          aria-label={thai ? 'วาล์วจ่ายน้ำเข้า RO' : 'RO Feed Water Supply Valve'}
          onChange={event => {
            const enabled = event.target.checked;
            setSupplyOn(enabled);
            playback.run({ ...scenario, inflow: enabled ? configuredInflow : 0 });
          }} />
      </label>
      <div className="simulation-fields">
        {inputs.map(field => {
          const label = `${field[language]} (${field.unit})`;
          const value = field.key === 'inflow' ? configuredInflow : scenario[field.key];
          const disabled = field.key === 'inflow' && !supplyOn;
          return <div className="simulation-field" key={field.key}>
            <div className="simulation-field-heading">
              <label htmlFor={id + field.key}>{label}</label>
              <input id={id + field.key} type="number" step="any" min={field.min} max={field.limit} disabled={disabled}
                value={draft?.key === field.key ? draft.value : value}
                onBlur={() => setDraft(null)}
                onChange={event => {
                  const input = event.currentTarget;
                  setDraft({ key: field.key, value: input.value });
                  if (input.validity.valid && input.value !== '') updateField(field.key, input.valueAsNumber);
                }} />
            </div>
            <input type="range" aria-label={label} min={field.min > 0 ? Math.min(field.step, value) : 0}
              max={Math.max(field.scale, Math.ceil(value))} step={field.step} disabled={disabled} value={value}
              onChange={event => {
                setDraft(null);
                updateField(field.key, event.currentTarget.valueAsNumber);
              }} />
          </div>;
        })}
      </div>
    </div>
    <div className="simulation-results">
      <dl className="simulation-metrics">
        {cards.map(card => <div className="card" key={card.title}>
          <dt>{card.title}</dt>
          <dd>{card.value}</dd>
          <dd className="simulation-metric-note">{card.note}</dd>
          {card.reference !== null && <dd className="simulation-metric-note">{thai ? 'กรณีฐาน' : 'Baseline'} · {card.reference}</dd>}
        </div>)}
      </dl>
      <div className="simulation-water-results">
        <section className="card simulation-chart-panel">
          <header className="simulation-card-header">
            <div>
              <h3>{thai ? 'ปริมาณน้ำสำรองตามเวลา' : 'Water Reserve Over Time'}</h3>
              <p>{format.format(scenario.hours)} h · {thai ? 'น้ำเข้า' : 'Inflow'} {format.format(scenario.inflow)} m³/h
                {' · '}{thai ? 'ใช้น้ำ' : 'Demand'} {format.format(scenario.demand)} m³/h ({thai ? 'สุทธิ' : 'Net'} {format.format(net)} m³/h)</p>
            </div>
            <ul className="water-comparison-legend">
              <li>{thai ? 'กรณีทดลอง' : 'Current Run'}</li>
              {baseline && <li className="water-comparison-reference">{thai ? 'กรณีฐาน' : 'Baseline'}</li>}
            </ul>
          </header>
          <svg className="simulation-chart-svg" viewBox="0 0 610 270" role="img" aria-labelledby={id + '-plot'}>
            <title id={id + '-plot'}>{thai ? 'ปริมาณน้ำสำรองตามเวลา' : 'Water reserve in cubic metres over time'}</title>
            <defs>
              <linearGradient id={id + '-line'}><stop stopColor="var(--brand-accent)"/><stop offset="1" stopColor="var(--brand-purple)"/></linearGradient>
              <linearGradient id={id + '-area'} x2="0" y2="1"><stop stopColor="var(--brand-cyan)" stopOpacity=".28"/><stop offset="1" stopColor="var(--brand-violet)" stopOpacity=".025"/></linearGradient>
            </defs>
            {[0, 0.5, 1].map(fraction => <path key={fraction} className="simulation-chart-grid" d={`M${left} ${y(fraction * capacity)}H${right}`} />)}
            <polygon points={`${left},${bottom} ${line} ${right},${bottom}`} fill={`url(#${id}-area)`}/>
            <path d={`M${left} ${threshold}H${right}`} stroke="#dc8b18" strokeDasharray="5 4" />
            <path className="simulation-chart-axis" d={`M${left} ${bottom}H${right}`} />
            {baselineResult && <polyline points={plot(baselineResult.points)} fill="none" stroke="#a66b16"
              strokeWidth="2.5" strokeDasharray="7 5" strokeLinejoin="round" />}
            <polyline points={line} fill="none" stroke={`url(#${id}-line)`} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <line x1={x(progress)} x2={x(progress)} y1={top} y2={bottom} stroke="currentColor" opacity=".7" strokeDasharray="2 3" />
            <circle className="simulation-chart-dot" cx={x(progress)} cy={y(sample.volume)} r="6"/>
            <g className="simulation-chart-labels">
              {[0, 0.5, 1].map(fraction => <text key={fraction} x={left - 8} textAnchor="end" y={y(capacity * fraction) + 4}>
                {format.format(capacity * fraction)}{fraction === .5 ? '' : ' m³'}
              </text>)}
              {[0, 0.5, 1].map(fraction => <text key={fraction} x={x(fraction)} y={bottom + 25} textAnchor={fraction === 1 ? 'end' : fraction === 0 ? 'start' : 'middle'}>
                {format.format(scenario.hours * fraction)} h
              </text>)}
            </g>
          </svg>
          <footer className="simulation-chart-footer">
            <span>{thai ? 'เส้นอ้างอิงระดับน้ำต่ำ' : 'Low-level reference'} · {reserveThreshold * 100}%</span>
            <output>t = {elapsed.toFixed(1)} h · {sample.volume.toFixed(2)} m³</output>
            {baseline && <button type="button" className="simulation-text-button" onClick={clearBaseline}>{thai ? 'ล้างกรณีฐาน' : 'Clear Baseline'}</button>}
          </footer>
        </section>
        <WaterSimulationPlayback playback={playback} language={language} />
      </div>
    </div>
  </section>;
}
