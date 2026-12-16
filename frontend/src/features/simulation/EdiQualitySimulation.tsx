import { useId, useState } from 'react';
import type { Language } from '../../shared/i18n';

const presets = [
  { en: 'Ultrapure', th: 'เน้นความบริสุทธิ์', inputs: { flow: 50, voltage: 75, feed: 4.5, temperature: 25 } },
  { en: 'Eco Save', th: 'ประหยัดพลังงาน', inputs: { flow: 40, voltage: 55, feed: 4.5, temperature: 25 } },
  { en: 'High Feed TDS', th: 'สารละลายในน้ำเข้าสูง', inputs: { flow: 50, voltage: 85, feed: 12, temperature: 25 } },
];

const fields = [
  { key: 'flow', en: 'Simulated Flow Rate', th: 'อัตราการไหลจำลอง', unit: 'm³/day', min: 10, max: 100, step: 1 },
  { key: 'voltage', en: 'Simulated EDI Voltage', th: 'แรงดันไฟฟ้า EDI จำลอง', unit: '%', min: 10, max: 100, step: 1 },
  { key: 'feed', en: 'RO Feed Conductivity', th: 'ค่าการนำไฟฟ้าของน้ำป้อน EDI จาก RO', unit: 'µS/cm', min: 0.5, max: 22, step: 0.1 },
  { key: 'temperature', en: 'Feed Temperature', th: 'อุณหภูมิน้ำเข้า', unit: '°C', min: 15, max: 40, step: 1 },
] as const;

type QualityInputs = typeof presets[number]['inputs'];

const target = 15;
const maxResistivity = 18.2;
const nominalPowerKw = 2.36;

function estimateQuality({ flow, voltage, feed, temperature }: QualityInputs) {
  // Sandbox response curve referenced to the illustrative 50 m³/day, 75%, 4.5 µS/cm, 25°C case.
  const temperatureFactor = 1 + 0.02 * (temperature - 25);
  const nominalEfficiency = 1 - Math.exp(-75 / 35);
  const voltageEfficiency = 1 - Math.exp(-voltage / 35);
  const residual = nominalEfficiency / voltageEfficiency * (flow / 50) ** 0.35 / (4.5 * maxResistivity);
  const conductivity = Math.max(1 / maxResistivity, feed * residual * temperatureFactor);
  return {
    conductivity,
    resistivity: 1 / conductivity,
    power: nominalPowerKw * (voltage / 100) ** 2,
    removal: 100 * (1 - conductivity / (feed * temperatureFactor)),
  };
}

export function EdiQualitySimulation({ language }: { language: Language }) {
  const id = useId();
  const [inputs, setInputs] = useState<QualityInputs>(presets[0].inputs);
  const thai = language === 'th';
  const result = estimateQuality(inputs);
  const activePreset = presets.find(preset => fields.every(({ key }) => preset.inputs[key] === inputs[key]));
  const x = (voltage: number) => 70 + (voltage - 10) / 90 * 778;
  const y = (resistivity: number) => 246 - resistivity / 18.5 * 222;
  const curve = Array.from({ length: 91 }, (_, index) => {
    const voltage = index + 10;
    return `${x(voltage)},${y(estimateQuality({ ...inputs, voltage }).resistivity)}`;
  }).join(' ');
  const targetY = y(target);

  return <section className="simulation-workspace simulation-quality" aria-labelledby={id + '-title'}>
    <div className="card simulation-parameters">
      <header className="simulation-parameter-header">
        <h2 id={id + '-title'}>{thai ? 'พารามิเตอร์ชุด EDI' : 'EDI Stack Operating Inputs'}</h2>
        <p>{thai ? 'ทดลองผลของค่าป้อนต่อคุณภาพน้ำด้วยแบบจำลองตัวอย่าง' : 'Explore product water quality with an illustrative model'}</p>
      </header>
      <div className="simulation-presets">
        <h3>{thai ? 'โหมดการเดินระบบตัวอย่าง' : 'Operating Mode Presets'}</h3>
        <div role="group" aria-label={thai ? 'โหมดการเดินระบบตัวอย่าง' : 'Operating mode presets'}>
          {presets.map(preset => <button type="button" key={preset.en} aria-pressed={preset === activePreset}
            onClick={() => setInputs(preset.inputs)}>{preset[language]}</button>)}
        </div>
      </div>
      <div className="simulation-fields">
        {fields.map(field => <div className="simulation-field" key={field.key}>
          <div className="simulation-field-heading">
            <label htmlFor={id + field.key}>{field[language]} ({field.unit})</label>
            <output htmlFor={id + field.key}>{inputs[field.key]} {field.unit}</output>
          </div>
          <input id={id + field.key} type="range" min={field.min} max={field.max} step={field.step} value={inputs[field.key]}
            onChange={event => {
              const value = event.currentTarget.valueAsNumber;
              setInputs(current => ({ ...current, [field.key]: value }));
            }} />
        </div>)}
      </div>
    </div>
    <div className="simulation-results">
      <dl className="simulation-metrics simulation-quality-metrics">
        <div className="card">
          <dt>{thai ? 'ค่าการนำไฟฟ้าจำลอง' : 'Simulated Conductivity'}</dt>
          <dd>{result.conductivity.toFixed(3)} µS/cm</dd>
          <dd className="simulation-metric-note">{thai ? 'เป้าหมายจำลอง' : 'Simulation target'} ≤ {(1 / target).toFixed(3)} µS/cm</dd>
          <dd className="simulation-quality-badge" data-met={result.resistivity >= target}>{result.resistivity >= target
            ? (thai ? 'ถึงเป้าหมายจำลอง' : 'Simulation target met')
            : (thai ? 'ต่ำกว่าเป้าหมายความต้านทาน' : 'Below resistivity target')}</dd>
        </div>
        <div className="card">
          <dt>{thai ? 'ความต้านทานจำเพาะของน้ำผลิต' : 'Product Resistivity'}</dt>
          <dd>{result.resistivity.toFixed(1)} MΩ·cm</dd>
          <dd className="simulation-metric-note">{thai ? 'เป้าหมายจำลอง' : 'Simulation target'} ≥ {target.toFixed(1)} MΩ·cm</dd>
        </div>
        <div className="card">
          <dt>{thai ? 'กำลังไฟ DC โดยประมาณ' : 'Estimated DC Rectifier Power'}</dt>
          <dd>{result.power.toFixed(2)} kW</dd>
          <dd className="simulation-metric-note">{result.removal.toFixed(1)}% {thai ? 'ค่าการนำไฟฟ้าลดลง (จำลอง)' : 'simulated conductivity reduction'}</dd>
        </div>
      </dl>
      <section className="card simulation-chart-panel simulation-quality-chart">
        <header className="simulation-card-header">
          <div>
            <h3>{thai ? 'แรงดันไฟฟ้า EDI เทียบกับความต้านทานจำเพาะ' : 'EDI Voltage vs. Product Purity Curve'}</h3>
            <p>{thai ? 'ความต้านทานจำเพาะจำลองที่แรงดัน 10–100% โดยใช้ค่าป้อนที่เลือก' :
              'Simulated resistivity (MΩ·cm) across 10–100% DC stack voltage at the selected feed conditions.'}</p>
          </div>
          <span className="simulation-operating-point">{thai ? 'จุดทำงานที่เลือก' : 'Current Operating Point'}</span>
        </header>
        <svg className="simulation-chart-svg" viewBox="0 0 875 286" role="img" aria-labelledby={id + '-chart'}>
          <title id={id + '-chart'}>{thai ? 'กราฟแรงดันไฟฟ้าและความต้านทานจำเพาะ' : 'DC voltage versus simulated product resistivity'}</title>
          <path className="simulation-chart-grid" d={`M70 ${y(18.5)}H848`} />
          <path className="simulation-chart-axis" d={`M70 ${y(0)}H848`} />
          <path d={`M70 ${targetY}H848`} stroke="#009d8e" strokeWidth="1.5" strokeDasharray="6 5" />
          <polyline points={curve} fill="none" stroke="var(--brand-purple)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <circle className="simulation-chart-dot" cx={x(inputs.voltage)} cy={y(result.resistivity)} r="7.5"/>
          <g className="simulation-chart-labels">
            <text x="61" y={y(18.5) + 4} textAnchor="end">18.5</text>
            <text x="61" y={y(0) + 4} textAnchor="end">0</text>
            <text x="848" y={targetY - 7} textAnchor="end" fill="var(--sim-success)">≥ {target.toFixed(1)} MΩ·cm</text>
            <text x={x(10)} y="273">10%</text>
            <text x={x(55)} y="273" textAnchor="middle">55%</text>
            <text x={x(100)} y="273" textAnchor="end">100%</text>
          </g>
        </svg>
        <footer className="simulation-chart-footer"><span>{thai
          ? `ใช้สูตรตัวอย่างและสมมติว่ากำลังไฟที่แรงดันเต็มอยู่ที่ ${nominalPowerKw} kW`
          : `Illustrative model with an assumed ${nominalPowerKw} kW at full voltage.`}</span></footer>
      </section>
    </div>
  </section>;
}
