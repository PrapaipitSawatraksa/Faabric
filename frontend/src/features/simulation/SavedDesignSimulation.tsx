import { ThemedOptionMenu } from '../dashboard/DashboardSystemMenu';
import { memo, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Box3, Vector3, type Vector3Tuple } from 'three';
import { catalog, type Equipment } from '../design-mode/catalog';
import { DesignScene } from '../design-mode/DesignScene';
import { defaultTankTransparency } from '../design-mode/tankShell';
import { useTankShell } from '../design-mode/useTankShell';
import { readDesignLibrary, type SavedDesign } from '../design-mode/designProject';
import { TankLevelOverlay } from './TankLevelOverlay';
import { isTransferTank } from './tankTransfer';
import { WaterPlaybackControls } from './WaterPlaybackControls';
import type { WaterPlayback } from './useWaterPlayback';
import type { Theme } from '../../shared/ThemeToggle';
import type { Language } from '../../shared/i18n';
import './saved-design-simulation.css';

export function loadSavedDesigns() {
  try {
    return { designs: readDesignLibrary()?.designs ?? [], failed: false };
  } catch {
    return { designs: [], failed: true };
  }
}

function getFrame(design: SavedDesign) {
  const box = new Box3();
  for (const item of design.items) {
    const center = new Vector3(...item.position);
    const size = Math.max(1, ...item.scale.map(Math.abs));
    box.expandByPoint(center.clone().addScalar(size));
    box.expandByPoint(center.clone().addScalar(-size));
  }
  for (const route of design.routes) {
    for (const [x, z] of route.points) box.expandByPoint(new Vector3(x, 0, z));
  }
  const center = box.getCenter(new Vector3()).toArray();
  return { center, radius: Math.max(3, box.getSize(new Vector3()).length() / 2) };
}

const SavedLayoutScene = memo(function SavedLayoutScene({ design, running, tankId, receiverId, receiverPath, snapshot, receiverSnapshot, language, theme, shellOpacity, onToggleValve }: {
  design: SavedDesign;
  running: boolean;
  tankId: string;
  snapshot: WaterPlayback['snapshot'];
  receiverSnapshot: WaterPlayback['receiverSnapshot'];
  receiverId?: string;
  receiverPath?: string[];
  shellOpacity?: number;
  onToggleValve: (id: string) => void;
  language: Language;
  theme: Theme;
}) {
  const idleSnapshot = useRef({ elapsed: 0, level: 0, volume: 0 });
  const frame = useMemo(() => getFrame(design), [design]);
  const cameraFar = Math.max(150, frame.radius * 30);
  const cameraOptions = useMemo(() => ({
    position: [9, 8, 11] as Vector3Tuple, fov: 44, near: 0.05, far: cameraFar,
  }), [cameraFar]);
  const isThai = language === 'th';
  return <div className="saved-simulation-viewport">
    <Canvas dpr={[1, 1.5]} camera={cameraOptions}
      fallback={<p>{isThai ? 'เบราว์เซอร์นี้ไม่รองรับ WebGL' : 'This browser does not support WebGL.'}</p>}>
      <DesignScene directValveControls onToggleValve={onToggleValve} theme={theme} items={design.items} pipes={design.pipes} routes={design.routes} frame={frame} previewFlow={running}
        flowFilter={(from, to) => {
          if (!from || !to) return false;
          if (receiverId) return receiverPath?.some((id, index) => id === from && receiverPath[index + 1] === to) ?? false;
          return !design.items.some(item => item.valveClosed && (item.id === from || item.id === to));
        }}
        renderEquipmentOverlay={item => {
          if (!isTransferTank(item)) return undefined;
          const levelSnapshot = item.id === tankId ? snapshot : item.id === receiverId ? receiverSnapshot : idleSnapshot;
          return {
            shellOpacity: item.id === tankId ? shellOpacity : 1 - defaultTankTransparency / 100,
            render: (insideTank3q, interior) => <TankLevelOverlay snapshot={levelSnapshot} language={language} tankId={item.id} insideTank3q={insideTank3q} interior={interior} />,
          };
        }} />
    </Canvas>
  </div>;
});

function SavedLayout({ design, language, theme, playback, selectedTankId, receiverId, receiverPath, onToggleValve, onTankChange, sourceId, inletTankId, inletOptions, onInletChange }: {
  design: SavedDesign;
  language: Language;
  theme: Theme;
  playback: WaterPlayback;
  selectedTankId: string | null;
  receiverId?: string;
  receiverPath?: string[];
  onToggleValve: (id: string) => void;
  onTankChange: (id: string) => void;
  sourceId: string;
  inletTankId: string;
  inletOptions: Equipment[];
  onInletChange: (id: string) => void;
}) {
  const [running, setRunning] = useState(false);
  const [transparencyOverrides, setTransparencyOverrides] = useState<Record<string, number>>({});
  const tanks = design.items.filter(isTransferTank);
  const tankId = selectedTankId === null ? tanks[0]?.id ?? '' :
    tanks.find(tank => tank.id === selectedTankId)?.id ?? '';
  const selectedTank = tanks.find(tank => tank.id === sourceId);
  const supportsTransparency = useTankShell(selectedTank) || Boolean(selectedTank);
  const transparency = transparencyOverrides[sourceId] ?? selectedTank?.shellTransparency ?? defaultTankTransparency;
  const isThai = language === 'th';
  const closedRoutes = design.routes.filter(route => route.from && route.to).length;
  const connected = design.pipes.length + closedRoutes;
  const open = design.routes.length - closedRoutes;
  const transferring = receiverId !== undefined;
  const flowPlaying = transferring ? playback.playing : running;
  const format = new Intl.NumberFormat(language, { maximumFractionDigits: 3 });
  const transferred = format.format(playback.sample.transferred);
  const transferRate = format.format(playback.sample.delivered);

  return <>
    <div className="saved-simulation-controls">
      <button type="button" disabled={connected === 0} aria-pressed={flowPlaying}
        onClick={transferring ? playback.toggle : () => setRunning(current => !current)}>
        {flowPlaying ? (isThai ? 'หยุดดูการไหล' : 'Stop Flow') : (isThai ? 'เริ่มดูการไหล' : 'Run Flow')}
      </button>
      <ul className="saved-simulation-summary">
        <li>{design.items.length} {isThai ? 'อุปกรณ์' : 'objects'}</li>
        <li>{connected} {isThai ? 'ท่อที่ต่อครบ' : 'connected pipes'}</li>
        <li>{open} {isThai ? 'แนวท่อปลายเปิด' : 'open routes'}</li>
      </ul>
    </div>
    <div className="saved-simulation-controls">
      <span className="simulation-field-label">{isThai ? 'ถังสำหรับ What-if' : 'What-if tank'}</span>
      <ThemedOptionMenu label={isThai ? 'ถังสำหรับ What-if' : 'What-if tank'} value={tankId}
        disabled={tanks.length === 0} onChange={onTankChange}
        options={[
          { value: '', label: isThai ? 'เลือกถังน้ำ' : 'Choose a water tank' },
          ...tanks.map(tank => ({
            value: tank.id, label: tank.displayName ?? (tank.modelAsset?.name ?? catalog[tank.kind][language]) + ' #' + tank.id,
          })),
        ]} />
      {tankId && <a href="#water-what-if">{isThai ? 'ไปที่ค่าจำลอง What-if' : 'Edit What-if inputs'}</a>}
    </div>
    {tankId && <div className="saved-simulation-controls">
      <span>{isThai ? 'ให้น้ำเข้าจาก' : 'Supply from'}</span>
      <ThemedOptionMenu label={isThai ? 'ถังต้นทาง' : 'Source tank'} value={inletTankId}
        onChange={onInletChange} options={[
          { value: '', label: isThai ? 'ใช้ถัง What-if เป็นต้นทาง' : 'Use What-if tank as source' },
          ...inletOptions.map(tank => ({ value: tank.id, label: tank.displayName ?? catalog[tank.kind][language] + ' #' + tank.id })),
        ]} />
      {inletTankId && <span>{isThai ? 'ค่า What-if ใช้กับถังต้นทาง' : 'What-if inputs apply to the source tank'}</span>}
      {!inletOptions.length && <span>{isThai ? 'ยังไม่มีถังต้นทางที่ต่อเข้าถังนี้' : 'No upstream tank is connected'}</span>}
    </div>}
    {transferring && <p className="saved-simulation-note">
      {isThai ? `ถัง #${sourceId} จ่ายออก ${transferred} m³ · ถัง #${receiverId} รับเข้า ${transferred} m³ · อัตรา ${transferRate} m³/h`
        : `Tank #${sourceId} sent ${transferred} m³ · Tank #${receiverId} received ${transferred} m³ · Rate ${transferRate} m³/h`}
    </p>}
    {supportsTransparency && <div className="saved-simulation-transparency">
      <label htmlFor="simulation-tank-transparency">{isThai ? 'ความโปร่งใสของผนังถัง' : 'Tank wall transparency'}</label>
      <div className="saved-simulation-transparency-track">
        <span>{isThai ? 'ทึบ' : 'Opaque'}</span>
        <input id="simulation-tank-transparency" type="range" min={0} max={100} step={1} value={transparency}
          aria-valuetext={`${transparency}%`} onChange={event => {
            const value = event.target.valueAsNumber;
            setTransparencyOverrides(current => ({ ...current, [sourceId]: value }));
          }} />
        <span>{isThai ? 'ใส' : 'Clear'}</span>
        <output htmlFor="simulation-tank-transparency">{transparency}%</output>
      </div>
    </div>}
    {design.items.some(item => item.kind === 'valve') && <div className="saved-simulation-controls">
      <span>{isThai ? 'วาล์วจำลอง · คลิกวาล์วในฉากเพื่อสลับ' : 'Simulated valves · Click a valve in the scene to toggle'}</span>
      {design.items.filter(item => item.kind === 'valve').map(item => <button type="button" key={item.id}
        aria-pressed={!item.valveClosed} onClick={() => onToggleValve(item.id)}>
        {item.displayName ?? catalog.valve[language] + ' #' + item.id} · {item.valveClosed
          ? (isThai ? 'ปิด' : 'Closed') : (isThai ? 'เปิด' : 'Open')}
      </button>)}
      {playback.transferBlocked && <span role="status">{isThai ? 'วาล์วปิดกั้นการส่งน้ำ' : 'A closed valve blocks transfer'}</span>}
    </div>}
    <SavedLayoutScene onToggleValve={onToggleValve} design={design} running={flowPlaying && (!transferring || playback.sample.delivered > 0)}
      tankId={sourceId} receiverId={receiverId} receiverPath={receiverPath} snapshot={playback.snapshot} receiverSnapshot={playback.receiverSnapshot}
      language={language} theme={theme} shellOpacity={supportsTransparency ? 1 - transparency / 100 : undefined} />
    {tankId && <WaterPlaybackControls playback={playback} language={language} />}
    {selectedTankId && !tankId && <p role="status">{isThai
      ? 'ไม่พบถังที่บันทึกไว้ในแบบนี้ กรุณาเลือกถังใหม่'
      : 'The saved tank is no longer in this layout. Choose another tank.'}</p>}
    {tanks.length === 0 && <p>{isThai
      ? 'เพิ่มถังน้ำใน Design Mode แล้วบันทึกแบบเพื่อดูระดับน้ำบนฉาก 3D'
      : 'Add a water tank in Design Mode and save the layout to display a 3D water level.'}</p>}
    {connected === 0 && <p>{isThai
      ? 'แบบนี้ยังไม่มีท่อที่ต่อครบ กรุณาเชื่อม OUT → IN ใน Design Mode แล้วบันทึกอีกครั้ง'
      : 'Connect an OUT port to an IN port in Design Mode, then save to enable flow.'}</p>}
    <p className="saved-simulation-note">{transferring
      ? (isThai
        ? `ถังปลายทางเริ่มว่าง (ความจุ ${format.format(playback.receiverCapacity ?? 0)} m³) ระบบใช้อัตราความต้องการน้ำและหยุดส่งเมื่อถังปลายทางเต็ม`
        : `The receiving tank starts empty (capacity ${format.format(playback.receiverCapacity ?? 0)} m³). Transfer uses the demand setting and stops when the receiver is full.`)
      : (isThai
        ? 'แอนิเมชันแสดงทิศทางน้ำตามแนวท่อ ยังไม่คำนวณอัตราการไหลหรือแรงดัน'
        : 'The animation shows flow direction. Flow rate and pressure are not calculated.')}</p>
  </>;
}

export function SavedDesignSimulation({ language, theme, design, designId, failed, playback, selectedTankId, receiverId, receiverPath, onToggleValve, onTankChange, sourceId, inletTankId, inletOptions, onInletChange }: {
  language: Language;
  theme: Theme;
  design?: SavedDesign;
  designId: string;
  failed: boolean;
  selectedTankId: string | null;
  receiverId?: string;
  receiverPath?: string[];
  onToggleValve: (id: string) => void;
  onTankChange: (id: string) => void;
  sourceId: string;
  inletTankId: string;
  inletOptions: Equipment[];
  onInletChange: (id: string) => void;
  playback: WaterPlayback;
}) {
  const isThai = language === 'th';

  return <section id="simulation-saved-design" className="card saved-simulation" aria-labelledby="saved-simulation-title">
    <h2 id="saved-simulation-title">{isThai ? 'เล่นผลบนผังสามมิติ' : '3D Layout Playback'}</h2>
    {failed && <p role="alert">{isThai ? 'อ่านแบบที่บันทึกไม่ได้' : 'Could not read saved designs.'}</p>}
    {designId && !design && !failed && <p role="status">{isThai
      ? 'ไม่พบแบบ 3D ที่อ้างอิงไว้ ผล What-if ยังเปิดดูได้'
      : 'The referenced 3D layout is unavailable. The What-if results are still available.'}</p>}
    {design && <SavedLayout key={design.id} design={design} language={language} theme={theme} playback={playback}
      selectedTankId={selectedTankId} sourceId={sourceId} inletTankId={inletTankId} inletOptions={inletOptions} onInletChange={onInletChange} receiverId={receiverId} receiverPath={receiverPath} onToggleValve={onToggleValve} onTankChange={onTankChange} />}
  </section>;
}
