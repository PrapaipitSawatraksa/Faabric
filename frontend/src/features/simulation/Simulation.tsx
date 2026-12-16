import { useMemo, useRef, useState } from 'react';
import { SavedDesignSimulation, loadSavedDesigns } from './SavedDesignSimulation';
import { ThemedOptionMenu } from '../dashboard/DashboardSystemMenu';
import { findTankReceiver, isTransferTank, tankCapacity } from './tankTransfer';
import { SavedSimulationControls } from './SavedSimulationControls';
import { EdiQualitySimulation } from './EdiQualitySimulation';
import type { WaterScenario } from './waterBalance';
import { WaterWhatIf } from './WaterWhatIf';
import { useWaterPlayback } from './useWaterPlayback';
import type { Theme } from '../../shared/ThemeToggle';
import type { Language } from '../../shared/i18n';
import './simulation.css';

export function Simulation({ language, theme, designId, onDesignChange }: {
  language: Language;
  theme: Theme;
  designId: string;
  onDesignChange: (id: string) => void;
}) {
  const [tab, setTab] = useState<'water' | 'quality'>('water');
  const [inletTankId, setInletTankId] = useState('');
  const [tankId, setTankId] = useState<string | null>(null);
  const [baseline, setBaseline] = useState<WaterScenario | null>(null);
  const [restoredVersion, setRestoredVersion] = useState(0);
  const [{ designs, failed }, setLayouts] = useState(loadSavedDesigns);
  const dialog = useRef<HTMLDialogElement>(null);
  const thai = language === 'th';
  const [valveOverrides, setValveOverrides] = useState<Record<string, boolean>>({});
  const savedDesign = designs.find(entry => entry.id === designId);
  const design = useMemo(() => savedDesign && {
    ...savedDesign, items: savedDesign.items.map(item => item.kind === 'valve'
      ? { ...item, valveClosed: valveOverrides[item.id] ?? item.valveClosed } : item),
  }, [savedDesign, valveOverrides]);
  const whatIfTankId = tankId ?? design?.items.find(isTransferTank)?.id ?? '';
  const sourceId = inletTankId || whatIfTankId;
  const receiver = findTankReceiver(design, sourceId, inletTankId ? whatIfTankId : undefined);
  const inletOptions = useMemo(() => design?.items.filter(item => isTransferTank(item) &&
    item.id !== whatIfTankId && findTankReceiver(design, item.id, whatIfTankId)) ?? [], [design, whatIfTankId]);
  const scope = JSON.stringify([designId, sourceId, inletTankId ? whatIfTankId : ""]);
  const playback = useWaterPlayback(receiver, scope, tankCapacity(design?.items.find(item => item.id === sourceId)));
  const tabs = [
    { id: 'water', label: thai ? 'สมดุลน้ำและน้ำสำรอง' : 'Water Balance & Tank Reserve' },
    { id: 'quality', label: thai ? 'คุณภาพน้ำและค่าการนำไฟฟ้า EDI' : 'EDI Water Quality & Conductivity' },
  ] as const;

  return <div className="simulation-page">
    <header className="simulation-page-heading">
      <div className="simulation-heading-title">
        <h1>Simulation Studio</h1>
        <span className="simulation-sandbox">Sandbox</span>
      </div>
      <div className="simulation-toolbar">
        <ThemedOptionMenu value={designId} label={thai ? 'เลือกผังจำลอง' : 'Choose simulation layout'}
          fallback={thai ? 'ไม่พบผังที่บันทึก' : 'Saved layout unavailable'}
          options={[
            { value: '', label: thai ? 'ผังมาตรฐาน EDI Line 1 (5 m³)' : 'Standard EDI Line 1 (5 m³)' },
            ...designs.map(entry => ({ value: entry.id, label: entry.name })),
          ]}
          onOpen={() => setLayouts(loadSavedDesigns())}
          onChange={id => {
            onDesignChange(id);
            setTankId(null);
            setInletTankId("");
            setValveOverrides({});
            playback.reset();
          }} />
        <button type="button" className="simulation-baseline-button" aria-pressed={!!baseline}
          disabled={tab !== 'water'} onClick={() => setBaseline(playback.scenario)}>
          <span aria-hidden="true" />
          {baseline ? (thai ? 'อัปเดตกรณีฐาน' : 'Update Baseline') : (thai ? 'ตั้งกรณีฐาน' : 'Set Baseline')}
        </button>
        <button type="button" className="simulation-primary" onClick={() => dialog.current?.showModal()}>
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12l4 4v12a2 2 0 0 1-2 2Z"/><path d="M7 3v6h9V3M7 21v-8h10v8"/></svg>
          {thai ? 'บันทึก / เปิด' : 'Save / Load'}
        </button>
      </div>
    </header>
    <div className="simulation-mode-row">
      <div className="simulation-modes" role="group" aria-label={thai ? 'โหมดจำลอง' : 'Simulation mode'}>
        {tabs.map(mode => <button type="button" key={mode.id} aria-pressed={tab === mode.id}
          onClick={() => {
            if (mode.id === 'quality' && playback.playing) playback.toggle();
            setTab(mode.id);
          }}>
          {mode.id === 'water'
            ? <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2C9 6 5 9 5 14a7 7 0 0 0 14 0c0-5-4-8-7-12Z"/></svg>
            : <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 12h5l3-9 4 18 3-9h5"/></svg>}
          {mode.label}
        </button>)}
      </div>
      <span className="simulation-solver-status"><span aria-hidden="true" />EDI Water System · {thai ? 'คำนวณอัตโนมัติ' : 'Reactive Solver Active'}</span>
    </div>
    <div hidden={tab !== 'water'} className="simulation-water-panel">
      <WaterWhatIf key={scope + restoredVersion} language={language} playback={playback} baseline={baseline}
        clearBaseline={() => setBaseline(null)} />
      {(designId || failed) && <SavedDesignSimulation language={language} theme={theme} design={design} designId={designId}
        sourceId={sourceId} inletTankId={inletTankId} inletOptions={inletOptions} onInletChange={id => {
          setInletTankId(id);
          playback.reset();
        }}
        receiverPath={receiver?.openPath} onToggleValve={id => {
          const valve = design?.items.find(item => item.id === id && item.kind === 'valve');
          if (!valve) return;
          const closed = !valve.valveClosed;
          const updatedDesign = design && {
            ...design, items: design.items.map(item => item.id === id ? { ...item, valveClosed: closed } : item),
          };
          const updatedReceiver = findTankReceiver(updatedDesign, sourceId, inletTankId ? whatIfTankId : undefined);
          playback.recordValveChange(updatedReceiver?.blocked ?? false);
          setValveOverrides(current => ({ ...current, [id]: closed }));
        }}
        failed={failed} playback={playback} selectedTankId={tankId} receiverId={receiver?.id} onTankChange={id => {
          setTankId(id);
          setInletTankId("");
          playback.reset();
        }} />}
    </div>
    <div hidden={tab !== 'quality'}><EdiQualitySimulation language={language} /></div>
    <dialog ref={dialog} className="simulation-dialog" aria-label={thai ? 'บันทึกและเปิดผลจำลองน้ำสำรอง' : 'Save and load water balance simulations'}>
      <button type="button" className="simulation-dialog-close" aria-label={thai ? 'ปิด' : 'Close'} onClick={() => dialog.current?.close()}>×</button>
      <SavedSimulationControls language={language} getRun={() => ({
        scenario: playback.scenario,
        baseline,
        designId,
        tankId: whatIfTankId,
        inletTankId,
        progress: playback.progress,
      })} onRestore={record => {
        setLayouts(loadSavedDesigns());
        onDesignChange(record.designId);
        setTankId(record.tankId);
        setInletTankId(record.inletTankId ?? "");
        setValveOverrides({});
        setBaseline(record.baseline);
        playback.run(record.scenario, record.progress, JSON.stringify([record.designId, record.inletTankId || record.tankId, record.inletTankId ? record.tankId : ""]));
        setRestoredVersion(current => current + 1);
        setTab('water');
        dialog.current?.close();
      }} />
    </dialog>
  </div>;
}
