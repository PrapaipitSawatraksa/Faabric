import type { Language } from '../../shared/i18n';
import type { WaterPlayback } from './useWaterPlayback';

export function WaterPlaybackControls({ playback, language, compact = false }: { playback: WaterPlayback; language: Language; compact?: boolean }) {
  const { playing, progress, elapsed, scenario, seek, toggle, speed, setSpeed } = playback;
  const isThai = language === 'th';
  const format = new Intl.NumberFormat(isThai ? 'th-TH' : 'en', { maximumFractionDigits: 3 });
  return <div className={compact ? "water-playback-controls is-compact" : "water-playback-controls"}>
    <button type="button" className="simulation-play-button" onClick={toggle}>
      {compact && <svg aria-hidden="true" viewBox="0 0 12 12"><path d={playing ? 'M2 1h3v10H2zm5 0h3v10H7z' : 'M2 1l9 5-9 5z'} /></svg>}
      {playing ? (isThai ? 'หยุดชั่วคราว' : 'Pause') : (isThai ? 'เล่น' : 'Play')}
    </button>
    <button type="button" onClick={() => seek(0)}>
      {isThai ? 'กลับไปต้นเวลา' : (compact ? 'Reset' : 'Reset time')}
    </button>
    <div className="simulation-playback-speeds" role="group" aria-label={isThai ? 'ความเร็วเล่นผลจำลอง' : 'Playback speed'}>
      {([1, 2, 4] as const).map(rate => <button key={rate} type="button" aria-pressed={speed === rate} onClick={() => setSpeed(rate)}>{rate}×</button>)}
    </div>
    <label>
      {!compact && <span>{isThai ? 'เวลาจำลอง' : 'Simulation time'} · {format.format(elapsed)} / {format.format(scenario.hours)} h</span>}
      <input type="range" min={0} max={1} step="any" value={progress}
        aria-label={isThai ? 'เวลาจำลอง' : 'Simulation time'} aria-valuetext={format.format(elapsed) + ' h'}
        onChange={event => seek(Number(event.target.value))} />
    </label>
  </div>;
}
