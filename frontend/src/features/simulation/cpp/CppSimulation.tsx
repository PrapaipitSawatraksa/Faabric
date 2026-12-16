import { useEffect, useRef, useState } from 'react';
import type { Language } from '../../../shared/i18n';
import type { WaterScenario } from '../waterBalance';
import { cppExample, scenarioInput } from './cppExample';
import type { RunnerMessage } from './cppRunner.worker';
import './cpp-simulation.css';

const sourceLimit = 60_000;
const inputLimit = 8_000;

type Draft = { source: string; input: string };
type Run = { state: 'idle' | 'loading' | 'running' | 'stopped' | 'timeout' }
  | { state: 'error'; diagnostic: string }
  | (Extract<RunnerMessage, { type: 'result' }> & { state: 'done' });

function loadDraft(storageKey: string, scenario: WaterScenario): Draft {
  const initial = { source: cppExample, input: scenarioInput(scenario) };
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    return data && typeof data.source === 'string' && typeof data.input === 'string'
      ? { source: data.source.slice(0, sourceLimit), input: data.input.slice(0, inputLimit) } : initial;
  } catch {
    return initial;
  }
}

export function CppSimulation({ language, scenario, userId }: {
  language: Language;
  scenario: WaterScenario;
  userId: string;
}) {
  const storageKey = 'faabric.simulation.cpp.v1.' + userId;
  const [draft, setDraft] = useState(() => loadDraft(storageKey, scenario));
  const [saveFailed, setSaveFailed] = useState(false);
  const [run, setRun] = useState<Run>({ state: 'idle' });
  const worker = useRef<Worker>();
  const timer = useRef<number>();
  const canRun = window.isSecureContext && typeof Worker === 'function' && typeof WebAssembly !== 'undefined';
  const busy = run.state === 'loading' || run.state === 'running';
  const thai = language === 'th';

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(draft));
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }, [draft, storageKey]);

  useEffect(() => () => {
    window.clearTimeout(timer.current);
    worker.current?.terminate();
    worker.current = undefined;
  }, []);

  function stop(state: 'stopped' | 'timeout') {
    window.clearTimeout(timer.current);
    worker.current?.terminate();
    worker.current = undefined;
    setRun({ state });
  }

  function start() {
    if (!canRun || busy || !draft.source.trim()) return;
    setRun({ state: 'loading' });
    try {
      const runner = worker.current ?? new Worker(new URL('./cppRunner.worker.ts', import.meta.url), { type: 'module' });
      worker.current = runner;
      runner.onmessage = ({ data }: MessageEvent<RunnerMessage>) => {
        if (worker.current !== runner) return;
        window.clearTimeout(timer.current);
        switch (data.type) {
          case 'running':
            setRun({ state: 'running' });
            timer.current = window.setTimeout(() => stop('timeout'), 15_000);
            break;
          case 'result':
            setRun({ ...data, state: 'done' });
            break;
          case 'error':
            runner.terminate();
            worker.current = undefined;
            setRun({ state: 'error', diagnostic: data.diagnostic });
            break;
        }
      };
      runner.onerror = event => {
        if (worker.current !== runner) return;
        window.clearTimeout(timer.current);
        runner.terminate();
        worker.current = undefined;
        setRun({ state: 'error', diagnostic: event.message });
      };
      timer.current = window.setTimeout(() => stop('timeout'), 90_000);
      runner.postMessage({
        ...draft,
        assetsUrl: new URL(import.meta.env.BASE_URL + 'clang/', window.location.href).href,
      });
    } catch (error) {
      window.clearTimeout(timer.current);
      worker.current?.terminate();
      worker.current = undefined;
      setRun({ state: 'error', diagnostic: error instanceof Error ? error.message : String(error) });
    }
  }

  let status = thai ? 'พร้อมรัน' : 'Ready';
  switch (run.state) {
    case 'loading': status = thai ? 'กำลังเตรียมคอมไพเลอร์…' : 'Preparing the compiler…'; break;
    case 'running': status = thai ? 'กำลังคอมไพล์และรัน…' : 'Compiling and running…'; break;
    case 'stopped': status = thai ? 'หยุดการรันแล้ว' : 'Run stopped'; break;
    case 'timeout': status = thai ? 'หมดเวลารอ ระบบหยุดการรันแล้ว' : 'Timed out. The run was stopped.'; break;
    case 'error': status = thai ? 'เปิดตัวรัน C++ ไม่สำเร็จ' : 'Could not start the C++ runner'; break;
    case 'done':
      status = run.exitCode === null ? (thai ? 'คอมไพล์หรือเริ่มโปรแกรมไม่สำเร็จ' : 'Compile or launch failed')
        : (thai ? 'โปรแกรมจบด้วยรหัส ' : 'Exited with code ') + run.exitCode;
      break;
  }

  return <section className="card cpp-lab" aria-labelledby="cpp-lab-title">
    <div className="cpp-lab-header">
      <div>
        <h2 id="cpp-lab-title">{thai ? 'เขียนโค้ดจำลอง C++' : 'C++ Simulation Lab'}</h2>
        <p>{thai ? 'แก้โค้ดตัวอย่าง หรือเขียนแบบจำลองเองด้วย C++20' : 'Edit the example or write your own model in C++20.'}</p>
      </div>
      <div className="cpp-actions">
        <button type="button" disabled={!canRun || busy || !draft.source.trim()} onClick={start}>{thai ? 'รัน C++' : 'Run C++'}</button>
        {busy && <button type="button" onClick={() => stop('stopped')}>{thai ? 'หยุด' : 'Stop'}</button>}
      </div>
    </div>
    {!canRun && <p role="status">{thai
      ? 'รัน C++ ได้ในเบราว์เซอร์ที่รองรับ WebAssembly ผ่าน localhost หรือ HTTPS'
      : 'Running C++ requires a browser with WebAssembly and a localhost or HTTPS connection.'}</p>}
    {saveFailed && <p role="status">{thai ? 'บันทึกโค้ดในเบราว์เซอร์ไม่ได้' : 'Could not save the draft in this browser.'}</p>}
    <div className="cpp-lab-grid">
      <div className="cpp-source">
        <label htmlFor="cpp-source">main.cpp</label>
        <textarea id="cpp-source" className="cpp-code" spellCheck={false} wrap="off" maxLength={sourceLimit}
          value={draft.source} disabled={busy}
          onChange={event => setDraft({ ...draft, source: event.currentTarget.value })} />
      </div>
      <div className="cpp-io">
        <label htmlFor="cpp-input">{thai ? 'อินพุต (stdin)' : 'Input (stdin)'}</label>
        <textarea id="cpp-input" spellCheck={false} rows={3} maxLength={inputLimit} value={draft.input} disabled={busy}
          onChange={event => setDraft({ ...draft, input: event.currentTarget.value })} />
        <div className="cpp-actions">
          <button type="button" disabled={busy} onClick={() => setDraft({ ...draft, input: scenarioInput(scenario) })}>
            {thai ? 'ใช้ค่าจาก What-if' : 'Use What-if values'}
          </button>
        </div>
        <p>{thai ? 'ตัวอย่างอ่าน 5 ค่าเรียงตามลำดับ ความจุถัง (m³), ระดับเริ่มต้น (%), น้ำเข้า (m³/h), ความต้องการ (m³/h), เวลา (h)' :
          'The example reads tank capacity (m³), starting level (%), inflow (m³/h), demand (m³/h), and time (h), in that order.'}</p>
        <h3>{thai ? 'ผลการรัน' : 'Run output'}</h3>
        <p role="status">{status}</p>
        {run.state === 'done' && <>
          {run.diagnostics && <pre tabIndex={0}>{run.diagnostics}</pre>}
          {run.output ? <pre tabIndex={0}>{run.output}</pre>
            : !run.diagnostics && <p>{thai ? 'โปรแกรมไม่มีข้อความออกทาง console' : 'The program produced no console output.'}</p>}
          {run.truncated && <p>{thai ? 'ตัดผลลัพธ์ที่เกิน 30,000 ตัวอักษร' : 'Output was truncated at 30,000 characters.'}</p>}
        </>}
        {run.state === 'error' && run.diagnostic && <pre tabIndex={0}>{run.diagnostic}</pre>}
      </div>
    </div>
  </section>;
}
