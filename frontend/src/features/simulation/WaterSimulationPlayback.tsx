import { useId } from 'react';
import type { Language } from '../../shared/i18n';
import { WaterPlaybackControls } from './WaterPlaybackControls';
import type { WaterPlayback } from './useWaterPlayback';
import { reserveThreshold } from './waterBalance';

export function WaterSimulationPlayback({ playback, language }: { playback: WaterPlayback; language: Language }) {
  const id = useId();
  const { scenario, playing, elapsed, sample: { volume, level, delivered, unmet, overflow } } = playback;
  const thai = language === 'th';
  const format = new Intl.NumberFormat(thai ? 'th-TH' : 'en', { maximumFractionDigits: 3 });
  const levelText = format.format(level) + '%';
  const tankTop = 22;
  const tankBottom = 184;
  const liquidTop = tankBottom - (tankBottom - tankTop) * level / 100;
  const threshold = tankBottom - (tankBottom - tankTop) * reserveThreshold;

  return <section className="card water-playback" aria-labelledby={id + '-title'}>
    <header className="simulation-card-header">
      <div>
        <h3 id={id + '-title'}>{thai ? 'เล่นผลจำลองตามเวลา' : 'Simulation Playback'}</h3>
        <p>{thai ? 'ระดับน้ำในถังและสมดุลการไหล' : 'Digital Twin tank level & flow balance'}</p>
      </div>
      <span className="simulation-time-pill">{elapsed.toFixed(1)} / {format.format(scenario.hours)} h</span>
    </header>
    <svg className="water-playback-tank" viewBox="0 0 365 206" role="img" aria-labelledby={id + '-tank-title'}>
      <title id={id + '-tank-title'}>{thai ? 'ถังน้ำสำรอง' : 'Reserve tank'} · {levelText} · {volume.toFixed(2)} / {format.format(scenario.capacity)} m³</title>
      <defs>
        <clipPath id={id + '-tank-clip'}><rect x="114" y={tankTop} width="139" height={tankBottom - tankTop} rx="17" /></clipPath>
        <linearGradient id={id + '-liquid'} x2="0" y2="1"><stop stopColor="var(--brand-cyan)"/><stop offset="1" stopColor="var(--brand-blue)"/></linearGradient>
      </defs>
      <rect className="water-tank-shell" x="114" y={tankTop} width="139" height={tankBottom - tankTop} rx="17" />
      <rect fill={`url(#${id}-liquid)`} x="114" y={liquidTop} width="139" height={tankBottom - liquidTop}
        clipPath={`url(#${id}-tank-clip)`} />
      <rect className="water-tank-outline" x="114" y={tankTop} width="139" height={tankBottom - tankTop} rx="17" />
      <path d={`M115 ${threshold}H252`} stroke="#efaa35" strokeDasharray="3 3" />
      <g className="water-tank-pipes">
        <path d={`M27 55H114M253 ${threshold}H342`} />
      </g>
      {scenario.inflow > 0 && <>
        <path className={playing ? 'water-flow-indicator is-moving' : 'water-flow-indicator'} d="M27 55H109" />
        <path fill="#00b8ec" d="M104 50l10 5-10 5z" />
      </>}
      {delivered > 0 && <>
        <path className={playing ? 'water-flow-indicator water-flow-out is-moving' : 'water-flow-indicator water-flow-out'}
          d={`M253 ${threshold}H336`} />
        <path fill="#3268ec" d={`M333 ${threshold - 5}l10 5-10 5z`} />
      </>}
      <rect x="132" y="80" width="103" height="48" rx="12" fill="var(--brand-navy)" />
      <g className="water-tank-caption">
        <text x="27" y="42">{thai ? 'น้ำเข้า' : 'Inflow'}</text>
        <text x="27" y="73" fill="var(--sim-accent)">{format.format(scenario.inflow)} m³/h</text>
        <text x="262" y={threshold - 14}>{thai ? 'น้ำที่จ่ายได้' : 'Delivered'}</text>
        <text x="262" y={threshold + 17} fill="var(--sim-accent)">{format.format(delivered)} m³/h</text>
        <text x="183.5" y="102" fill="#fff" textAnchor="middle" fontSize="17">{levelText}</text>
        <text x="183.5" y="119" fill="#9ee8ff" textAnchor="middle">{volume.toFixed(2)} / {format.format(scenario.capacity)} m³</text>
      </g>
    </svg>
    {(unmet > 0 || overflow > 0) && <p className="water-playback-events">
      {unmet > 0 ? `${thai ? 'น้ำขาดสะสม' : 'Cumulative shortfall'} · ${format.format(unmet)} m³`
        : `${thai ? 'น้ำล้นสะสม' : 'Cumulative overflow'} · ${format.format(overflow)} m³`}
    </p>}
    <WaterPlaybackControls playback={playback} language={language} compact />
  </section>;
}
