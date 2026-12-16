import { ThemedOptionMenu } from '../dashboard/DashboardSystemMenu';
import { useId, useState, type FormEvent } from 'react';
import type { Language } from '../../shared/i18n';
import { maxSimulationName, readSavedSimulations, saveSimulation, type SavedSimulation, type SimulationRun } from './simulationStorage';

function readLibrary() {
  try {
    return { records: readSavedSimulations(), failed: false };
  } catch {
    return { records: [], failed: true };
  }
}

export function SavedSimulationControls({ language, getRun, onRestore }: {
  language: Language;
  getRun: () => SimulationRun;
  onRestore: (record: SavedSimulation) => void;
}) {
  const id = useId();
  const isThai = language === 'th';
  const [library, setLibrary] = useState(readLibrary);
  const [name, setName] = useState('');
  const [selected, setSelected] = useState('');
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const record = library.records.find(entry => entry.id === selected);
  const dates = new Intl.DateTimeFormat(isThai ? 'th-TH' : 'en', { dateStyle: 'short', timeStyle: 'short' });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setNotice({ text: isThai ? 'ตั้งชื่อ Simulation ก่อนบันทึก' : 'Name this simulation before saving.', error: true });
      return;
    }
    try {
      const records = saveSimulation(name, getRun());
      setLibrary({ records, failed: false });
      setSelected(records[0].id);
      setName('');
      setNotice({ text: isThai ? 'บันทึก Simulation แล้ว' : 'Simulation saved.' });
    } catch {
      setNotice({ text: isThai ? 'บันทึกไม่ได้ กรุณาตรวจว่าเบราว์เซอร์อนุญาตให้จัดเก็บข้อมูลและมีพื้นที่พอ'
        : 'Could not save. Check that browser storage is available and has free space.', error: true });
    }
  }

  return <section id="simulation-saved-runs" className="card saved-simulation" aria-labelledby={id + '-title'}>
    <h2 id={id + '-title'}>{isThai ? 'บันทึก Simulation' : 'Saved Simulations'}</h2>
    <p>{isThai ? 'เก็บผล What-if ที่คำนวณล่าสุด ช่วงเวลาที่กำลังดู และถังที่เลือกไว้ในเบราว์เซอร์นี้'
      : 'Save the last calculated What-if, playback position, and selected tank in this browser.'}</p>
    <form className="saved-simulation-controls" onSubmit={submit}>
      <label htmlFor={id + '-name'}>{isThai ? 'ชื่อ Simulation' : 'Simulation name'}</label>
      <input id={id + '-name'} required maxLength={maxSimulationName} type="text" value={name}
        onChange={event => setName(event.target.value)} />
      <button type="submit">{isThai ? 'บันทึก Simulation' : 'Save Simulation'}</button>
    </form>
    <div className="saved-simulation-controls">
      <span className="simulation-field-label">{isThai ? 'รายการที่บันทึก' : 'Saved runs'}</span>
      <ThemedOptionMenu label={isThai ? 'รายการที่บันทึก' : 'Saved runs'} value={selected} onChange={setSelected}
        options={[
          { value: '', label: isThai ? 'เลือกรายการ' : 'Choose a saved run' },
          ...library.records.map(entry => ({ value: entry.id, label: entry.name + ' · ' + dates.format(new Date(entry.savedAt)) })),
        ]} />
      <button type="button" disabled={!record} onClick={() => {
        if (!record) return;
        onRestore(record);
        setNotice({ text: isThai ? 'เปิด Simulation ที่บันทึกแล้ว' : 'Saved simulation opened.' });
      }}>{isThai ? 'เปิดผลจำลอง' : 'Load Simulation'}</button>
    </div>
    {library.failed && <p role="alert">{isThai ? 'อ่านรายการ Simulation ที่บันทึกไว้ไม่ได้' : 'Could not read saved simulations.'}</p>}
    {notice && <p role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
  </section>;
}
