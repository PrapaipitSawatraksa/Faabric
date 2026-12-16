import { useEffect, useRef, useState } from 'react';
import { api } from '../../shared/api';
import type { Language } from '../../shared/i18n';
import type { MqttStatus, TelemetryRow } from '../../shared/types';
import './mqtt.css';

const refreshMs = 5000;
const systems = [
  { name: 'EDI Water System', topic: import.meta.env.VITE_EDI_MQTT_TOPIC?.trim() || 'dplus/EDI' },
  { name: 'Air Compressor', topic: import.meta.env.VITE_AIR_MQTT_TOPIC?.trim() || 'dplus/Air' },
] as const;

type MqttProps = {
  language: Language;
  status: MqttStatus;
  statusLabel: string;
};

type MessageFilters = { topic: string; device: string };

function readFilters(storageKey: string): MessageFilters {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
    return {
      topic: typeof saved?.topic === 'string' ? saved.topic : '',
      device: typeof saved?.device === 'string' ? saved.device : '',
    };
  } catch {
    return { topic: '', device: '' };
  }
}

async function copyPayload(payload: string) {
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(payload);
      return;
    } catch {
      // Allow copying on installations served over local HTTP.
    }
  }
  const focused = document.activeElement;
  const field = document.createElement('textarea');
  field.value = payload;
  field.readOnly = true;
  field.className = 'mqtt-clipboard-field';
  document.body.append(field);
  try {
    field.select();
    if (!document.execCommand('copy')) throw new Error('Copy failed');
  } finally {
    field.remove();
    if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  }
}

export function Mqtt(props: MqttProps) {
  const [system, setSystem] = useState<(typeof systems)[number]>(systems[0]);
  const thai = props.language === 'th';

  return <section className="mqtt-monitor" aria-labelledby="mqtt-title">
    <div className="mqtt-page-heading">
      <h1 id="mqtt-title">
        <span className="mqtt-page-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M2.5 8.5a15 15 0 0 1 19 0M5.7 12a10 10 0 0 1 12.6 0m-9.3 3.5a5 5 0 0 1 6 0" />
            <circle cx="12" cy="19" r="1" fill="currentColor" stroke="none" />
          </svg>
        </span>
        MQTT
      </h1>
      <div className="mqtt-systems" role="group" aria-label={thai ? 'เลือกระบบ MQTT' : 'MQTT systems'}>
        {systems.map(option => <button
          key={option.name}
          type="button"
          aria-pressed={system === option}
          onClick={() => setSystem(option)}
        >{option.name}</button>)}
      </div>
    </div>
    <MqttMessages key={system.name} {...props} systemName={system.name} defaultTopic={system.topic.replace(/\/+$/, '')} />
  </section>;
}

function FilterCard({ label, editLabel, value, filter, placeholder, field, thai, onSave }: {
  label: string;
  editLabel: string;
  value?: string;
  filter: string;
  placeholder: string;
  field: keyof MessageFilters;
  thai: boolean;
  onSave: (field: keyof MessageFilters, value: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const editButton = useRef<HTMLButtonElement>(null);
  const displayed = filter || value || '—';

  function closeEditor() {
    setEditing(false);
    editButton.current?.focus();
  }

  return <div className="mqtt-panel">
    <dt className="mqtt-filter-heading">
      <span>{filter ? editLabel : label}</span>
      <button className="mqtt-filter-edit" type="button" ref={editButton}
        aria-label={thai ? `แก้ไข${editLabel}` : `Edit ${editLabel}`}
        aria-expanded={editing} title={thai ? 'แก้ไขตัวกรอง' : 'Edit filter'}
        onClick={() => {
          if (editing) return closeEditor();
          setDraft(filter || value || '');
          setEditing(true);
        }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m15 5 4 4m-14 6 11-11a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L9 19l-5 1z" />
        </svg>
      </button>
    </dt>
    <dd>{editing ? <form className="mqtt-filter-form" onSubmit={event => {
      event.preventDefault();
      onSave(field, draft.trim());
      closeEditor();
    }} onKeyDown={event => { if (event.key === 'Escape') closeEditor(); }}>
      <input aria-label={editLabel} value={draft} placeholder={placeholder} autoFocus
        maxLength={field === 'topic' ? 1024 : 256} onChange={event => setDraft(event.target.value)} />
      <div className="mqtt-filter-actions">
        <button type="submit">{thai ? 'บันทึก' : 'Save'}</button>
        <button type="button" onClick={closeEditor}>{thai ? 'ยกเลิก' : 'Cancel'}</button>
        {filter && <button type="button" onClick={() => {
          onSave(field, '');
          closeEditor();
        }}>{thai ? 'ล้างตัวกรอง' : 'Clear filter'}</button>}
      </div>
    </form> : field === 'topic' ? <code>{displayed}</code> : displayed}</dd>
  </div>;
}

function MqttMessages({ language, status, statusLabel, systemName, defaultTopic }: MqttProps & {
  systemName: string;
  defaultTopic: string;
}) {
  const storageKey = `dplus-mqtt-filters:${systemName}`;
  const [filters, setFilters] = useState(() => readFilters(storageKey));
  const [message, setMessage] = useState<TelemetryRow | null>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const thai = language === 'th';
  const payloadJson = message ? JSON.stringify(message.payload, null, 2) : undefined;

  useEffect(() => {
    let timer: number;
    const controller = new AbortController();

    async function refresh() {
      try {
        const latest = await api.latest(controller.signal, filters.topic || defaultTopic, filters.device || undefined, !filters.topic);
        if (controller.signal.aborted) return;
        setMessage(latest);
        setLoadFailed(false);
      } catch {
        if (controller.signal.aborted) return;
        setLoadFailed(true);
      }
      timer = window.setTimeout(refresh, refreshMs);
    }

    void refresh();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [defaultTopic, filters]);

  function saveFilter(field: keyof MessageFilters, value: string) {
    if (filters[field] === value) return;
    const updated = { ...filters, [field]: value };
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch {
      // Keep the current page usable when browser storage is unavailable.
    }
    setMessage(undefined);
    setLoadFailed(false);
    setCopyStatus('idle');
    setFilters(updated);
  }

  useEffect(() => {
    if (copyStatus !== 'copied') return;
    const timer = window.setTimeout(() => setCopyStatus('idle'), 2000);
    return () => window.clearTimeout(timer);
  }, [copyStatus]);

  async function copyMessage() {
    if (payloadJson === undefined) return;
    try {
      await copyPayload(payloadJson);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
  }

  return <>
    <dl className="mqtt-overview">
      <div className="mqtt-panel">
        <dt>{thai ? 'สถานะ MQTT Broker' : 'MQTT broker status'}</dt>
        <dd><span className={`connection-status ${status}`} role="status">
          <span className="connection-dot" aria-hidden="true" />{statusLabel}
        </span></dd>
      </div>
      <FilterCard field="topic" thai={thai} filter={filters.topic} value={message?.topic} onSave={saveFilter}
        label={thai ? 'Topic ของข้อความล่าสุด' : 'Latest message topic'}
        editLabel={thai ? 'ตัวกรอง Topic' : 'Topic filter'} placeholder={defaultTopic} />
      <FilterCard field="device" thai={thai} filter={filters.device} value={message?.device_id} onSave={saveFilter}
        label={thai ? 'อุปกรณ์ที่ส่งข้อมูล' : 'Source device'}
        editLabel={thai ? 'ตัวกรอง Device ID' : 'Device ID filter'} placeholder={thai ? 'ทุกอุปกรณ์' : 'All devices'} />
      <div className="mqtt-panel">
        <dt>{thai ? 'เวลาที่บันทึกล่าสุด' : 'Last recorded at'}</dt>
        <dd>{message ? <time dateTime={message.recorded_at}>
          {new Date(message.recorded_at).toLocaleString(thai ? 'th-TH' : 'en-GB')}
        </time> : '—'}</dd>
      </div>
    </dl>

    <section className="mqtt-panel" aria-labelledby="mqtt-payload-title">
      <div className="mqtt-message-heading">
        <h2 id="mqtt-payload-title">{thai ? 'ข้อความล่าสุดที่บันทึก' : 'Latest stored message'}</h2>
        <div className="mqtt-message-actions">
          <small>{thai ? 'ตรวจข้อมูลใหม่ทุก 5 วินาที' : 'Checks for updates every 5 seconds'}</small>
          <button className="mqtt-copy" type="button" disabled={payloadJson === undefined} onClick={copyMessage}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {copyStatus === 'copied' ? <path d="m5 12 4 4L19 6" /> : <>
                <rect x="8" y="8" width="12" height="12" rx="2" />
                <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
              </>}
            </svg>
            {copyStatus === 'copied' ? (thai ? 'คัดลอกแล้ว' : 'Copied') : (thai ? 'คัดลอกข้อความ' : 'Copy message')}
          </button>
        </div>
      </div>
      <span className="mqtt-clipboard-field" role="status">{copyStatus === 'copied'
        ? (thai ? 'คัดลอกข้อความแล้ว' : 'Message copied') : ''}</span>
      {copyStatus === 'failed' && <p role="status">
        {thai ? 'คัดลอกข้อความไม่ได้' : 'Could not copy the message.'}
      </p>}
      {loadFailed && <p role="status">
        {message
          ? (thai ? 'โหลดข้อมูลใหม่ไม่ได้ กำลังแสดงข้อความล่าสุดที่โหลดได้' : 'Refresh failed. Showing the last successfully loaded message.')
          : (thai ? 'โหลดข้อมูล MQTT ไม่ได้ ระบบจะลองใหม่อัตโนมัติ' : 'Could not load MQTT data. The page will retry automatically.')}
      </p>}
      {payloadJson !== undefined ? <pre tabIndex={0} aria-labelledby="mqtt-payload-title"><code>{payloadJson}</code></pre>
        : !loadFailed && <p role="status">{message === null
          ? (filters.topic || filters.device
            ? (thai ? 'ไม่พบข้อความ MQTT ที่ตรงกับตัวกรอง' : 'No MQTT messages match the filters.')
            : (thai ? 'ยังไม่มีข้อความ MQTT ที่บันทึกไว้' : 'No MQTT messages have been stored yet.'))
          : (thai ? 'กำลังโหลดข้อมูล…' : 'Loading data…')}</p>}
    </section>
  </>;
}
