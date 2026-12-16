import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, type DashboardHistoryRange } from '../../shared/api';
import type { MqttStatus, TelemetryRow } from '../../shared/types';
import { t, type Language } from '../../shared/i18n';
import { canDeleteDashboard, dashboardNameLimit, dashboardSystemNames, deleteDashboard, ediTemplateWidgets, formatFor, loadDashboards, makeDashboardId, normalizeAppearance, saveDashboard, widgetIds, type CustomWidget, type DashboardLayout, type DashboardSystem, type DashboardTemplate, type Widget, type WidgetFormat, type WidgetFormats, type WidgetAppearances } from './dashboardLayouts';
import { DashboardWidgetCard, type WidgetControls } from './DashboardWidgetCard';
import { WidgetLibrary } from './WidgetLibrary';
import { DashboardLauncher } from './DashboardLauncher';
import { DashboardSystemMenu, dashboardSystems } from './DashboardSystemMenu';
import './dashboard.css';

type View = { page: 'list' } | { page: 'dashboard'; layout: DashboardLayout } | { page: 'edit'; layout: DashboardLayout; openLibrary?: boolean; focusName?: boolean; initialSystem?: DashboardSystem } | { page: 'create'; template: DashboardTemplate };

type DashboardRange = 'live' | DashboardHistoryRange;
const dashboardRanges = { live: 'Live', '1h': '1H', '24h': '24H', '7d': '7D' } as const;
const toolbarIcons = {
  back: 'm15 5-7 7 7 7',
  edit: 'M4 20h4L20 8l-4-4L4 16v4ZM14 6l4 4',
  view: 'M2 12s3.7-6 10-6 10 6 10 6-3.7 6-10 6-10-6-10-6ZM14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  plus: 'M12 4v16M4 12h16',
  save: 'M5 3h12l4 4v14H3V3h2Zm2 0v6h10V3M7 21v-8h10v8',
} as const;

function ToolbarIcon({ icon }: { icon: keyof typeof toolbarIcons }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={toolbarIcons[icon]} /></svg>;
}

type ToolbarContext = {
  language: Language;
  system: DashboardSystem;
  mqttStatus: MqttStatus;
  range: DashboardRange;
  onRangeChange: (range: DashboardRange) => void;
};

function DashboardToolbar({ language, system, mqttStatus, range, onRangeChange, title, onBack, editing, onEdit, onAdd, canSave = false, onDelete, onCancel, onRename, nameInput, onSystemChange }: ToolbarContext & {
  title: string;
  onRename?: () => void;
  nameInput?: { value: string; autoFocus: boolean; onChange: (name: string) => void };
  onSystemChange: (system: DashboardSystem) => void;
  onCancel?: () => void;
  onBack: () => void;
  editing: boolean;
  onEdit: () => void;
  onAdd: () => void;
  canSave?: boolean;
  onDelete?: () => void;
}) {
  const thai = language === 'th';
  const mqttLabel = {
    connected: thai ? 'MQTT สด' : 'Live MQTT',
    connecting: thai ? 'กำลังเชื่อมต่อ MQTT' : 'MQTT Connecting',
    reconnecting: thai ? 'กำลังเชื่อมต่อ MQTT ใหม่' : 'MQTT Reconnecting',
    disconnected: thai ? 'MQTT ขาดการเชื่อมต่อ' : 'MQTT Disconnected',
    unavailable: thai ? 'ตรวจสถานะ MQTT ไม่ได้' : 'MQTT Unavailable',
  }[mqttStatus];
  return <header className="dashboard-toolbar">
    <div className="dashboard-toolbar-heading">
      <button type="button" className="dashboard-toolbar-back" onClick={onBack}>
        <ToolbarIcon icon="back" />{thai ? 'กลับรายการแดชบอร์ด' : 'Back to Dashboards'}
      </button>
      {nameInput
        ? <input className="dashboard-toolbar-name" aria-label={thai ? 'ชื่อแดชบอร์ด' : 'Dashboard name'}
          value={nameInput.value} onChange={event => nameInput.onChange(event.currentTarget.value)}
          autoFocus={nameInput.autoFocus} maxLength={dashboardNameLimit} required placeholder={title} />
        : <h1 title={title}><button type="button" className="dashboard-toolbar-rename" onClick={onRename}
          title={thai ? 'เปลี่ยนชื่อแดชบอร์ด' : 'Rename dashboard'}>{title}</button></h1>}
      <DashboardSystemMenu value={system} options={dashboardSystems} onChange={onSystemChange}
        label={thai ? 'ระบบของแดชบอร์ด' : 'Dashboard system'} language={language} toolbar />
    </div>
    <div className="dashboard-toolbar-actions">
      <span className="dashboard-toolbar-mqtt" data-mqtt-status={mqttStatus}><i aria-hidden="true" />{mqttLabel}</span>
      <div className="dashboard-toolbar-range" role="group" aria-label={thai ? 'ช่วงเวลากราฟ' : 'Chart time range'}>
        {(Object.keys(dashboardRanges) as DashboardRange[]).map(id => <button type="button" key={id}
          aria-pressed={range === id} onClick={() => onRangeChange(id)}>{dashboardRanges[id]}</button>)}
      </div>
      <button type="button" className="dashboard-toolbar-edit" data-mode={editing ? 'view' : 'edit'} onClick={onEdit}>
        <ToolbarIcon icon={editing ? 'view' : 'edit'} />
        {editing ? (thai ? 'โหมดดู' : 'View Mode') : (thai ? 'โหมดแก้ไข' : 'Edit Mode')}
      </button>
      <button type="button" className="dashboard-toolbar-add" onClick={onAdd}>
        <ToolbarIcon icon="plus" />{thai ? 'เพิ่มวิดเจ็ต' : 'Add Widget'}
      </button>
      <button type="submit" className="dashboard-toolbar-save" disabled={!canSave}>
        <ToolbarIcon icon="save" />{thai ? 'บันทึก' : 'Save'}
      </button>
      {onCancel && <button type="button" onClick={onCancel}>{thai ? 'ยกเลิก' : 'Cancel'}</button>}
      {onDelete && <button type="button" className="dashboard-delete dashboard-toolbar-delete" onClick={onDelete}>
        {thai ? 'ลบแดชบอร์ด' : 'Delete dashboard'}
      </button>}
    </div>
  </header>;
}

function DashboardWidgets({ layout, language, range, mqttStatus, controls }: {
  layout: DashboardLayout;
  language: Language;
  range: DashboardRange;
  mqttStatus: MqttStatus;
  controls?: WidgetControls;
}) {
  const [latest, setLatest] = useState(() => new Map<string, TelemetryRow | null>());
  const [hasError, setHasError] = useState(false);
  const [history, setHistory] = useState(() => new Map<string, TelemetryRow[]>());
  const [historyFailed, setHistoryFailed] = useState(false);
  const bindings = new Map<Widget, string | undefined>(layout.customWidgets?.map(widget => [widget.id, widget.topic]));
  const topics = [...new Set(layout.widgets.map(id => bindings.get(id) ?? ''))].sort();
  const topicsKey = JSON.stringify(topics);
  const sourcesKey = JSON.stringify(topics.map(topic => ({ topic, device: range === 'live' ? undefined : latest.get(topic)?.device_id })));
  const needsHistory = layout.widgets.some(id => id !== 'status');
  const thai = language === 'th';

  useEffect(() => {
    const topics = JSON.parse(topicsKey) as string[];
    if (!topics.length) return;
    const controller = new AbortController();
    let timer: number | undefined;
    async function load() {
      const updates = await Promise.allSettled(topics.map(async topic =>
        [topic, await api.latest(controller.signal, topic || undefined)] as const));
      if (controller.signal.aborted) return;
      setLatest(current => {
        const next = new Map(current);
        for (const result of updates) {
          if (result.status === 'fulfilled') next.set(...result.value);
        }
        return next;
      });
      setHasError(updates.some(result => result.status === 'rejected'));
      timer = window.setTimeout(load, 2000);
    }
    void load();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [topicsKey]);

  useEffect(() => {
    setHistory(new Map());
    setHistoryFailed(false);
    if (!needsHistory) return;
    const sources = (JSON.parse(sourcesKey) as { topic: string; device?: string }[])
      .filter(source => range === 'live' || source.device);
    if (!sources.length) return;
    const controller = new AbortController();
    let timer: number | undefined;
    async function load() {
      const updates = await Promise.allSettled(sources.map(async ({ topic, device }) => [topic,
        range === 'live'
          ? await api.history(controller.signal, 100, topic || undefined)
          : await api.dashboardHistory(range, device ?? '', controller.signal, topic || undefined),
      ] as const));
      if (controller.signal.aborted) return;
      setHistory(current => {
        const next = new Map(current);
        for (const result of updates) {
          if (result.status === 'fulfilled') next.set(...result.value);
        }
        return next;
      });
      setHistoryFailed(updates.some(result => result.status === 'rejected'));
      timer = window.setTimeout(load, 5000);
    }
    void load();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [needsHistory, range, sourcesKey]);

  return <>
    {hasError && <p className="dashboard-note" role="status">{[...latest.values()].some(Boolean)
      ? (thai ? 'โหลดข้อมูลใหม่ไม่ได้ กำลังแสดงค่าล่าสุดที่โหลดได้' : 'Refresh failed. Showing the last loaded readings.')
      : t(language, 'waitingBackend')}</p>}
    {needsHistory && historyFailed && <p className="dashboard-note" role="status">
      {thai ? 'โหลดข้อมูลย้อนหลังไม่ได้ ระบบจะลองใหม่อัตโนมัติ' : 'Could not refresh historical readings. The dashboard will retry.'}
    </p>}
    {layout.widgets.length === 0 && <p className="dashboard-note">
      {thai ? 'ยังไม่มีวิดเจ็ตบนแดชบอร์ด กดปรับแต่งเพื่อเพิ่มวิดเจ็ต' : 'No widgets on this dashboard. Choose Add Widget to add one.'}
    </p>}
    <div className="dashboard-widgets">
      {layout.widgets.map((id, index) => {
        const topic = bindings.get(id) ?? '';
        const row = latest.get(topic);
        const samples = history.get(topic);
        const device = row?.device_id ?? samples?.[0]?.device_id;
        return <DashboardWidgetCard key={id} id={id} index={index}
          layout={layout} language={language} row={row} history={samples?.filter(entry => entry.device_id === device)}
          mqttStatus={mqttStatus} controls={controls} />;
      })}
    </div>
  </>;
}

function compressorWidgets(language: Language): CustomWidget[] {
  const fields = [
    ['Discharge pressure', 'แรงดันลมขาออก', 'discharge_pressure_bar', 'bar'],
    ['Air flow', 'อัตราการไหลของลม', 'air_flow_m3_min', 'm³/min'],
    ['Dew point', 'จุดน้ำค้าง', 'dew_point_c', '°C'],
    ['Motor current', 'กระแสมอเตอร์', 'motor_current_a', 'A'],
  ] as const;
  return fields.map(([en, th, field, unit]) => ({ id: `custom-${makeDashboardId()}`, label: language === 'th' ? th : en, field, unit }));
}

function DashboardEditor({ layout, template, toolbar, openLibrary, focusName, initialSystem, onBack, onCancel, onSave }: {
  layout?: DashboardLayout;
  template?: DashboardTemplate;
  toolbar: ToolbarContext;
  openLibrary?: boolean;
  focusName?: boolean;
  initialSystem?: DashboardSystem;
  onBack: () => void;
  onCancel: () => void;
  onSave: (draft: Omit<DashboardLayout, 'id'>) => boolean;
}) {
  const { language, range, mqttStatus } = toolbar;
  const [system, setSystem] = useState(initialSystem ?? toolbar.system);
  const [editing, setEditing] = useState(true);
  const [libraryOpen, setLibraryOpen] = useState(Boolean(openLibrary));
  const [name, setName] = useState(layout?.name ?? '');
  const [customWidgets, setCustomWidgets] = useState<CustomWidget[]>(() => layout?.customWidgets ?? (template === 'air' ? compressorWidgets(language) : []));
  const [selected, setSelected] = useState<Widget[]>(() => layout?.widgets ?? (template === 'edi' ? [...ediTemplateWidgets] : template === 'air' ? customWidgets.map(widget => widget.id) : []));
  const [formats, setFormats] = useState<WidgetFormats>(layout?.formats ?? {});
  const [appearances, setAppearances] = useState<WidgetAppearances>(layout?.appearances ?? {});
  const [failed, setFailed] = useState(false);
  const allIds: Widget[] = [...widgetIds, ...customWidgets.map(widget => widget.id)];
  const thai = language === 'th';

  function addWidget(widget: CustomWidget, format: WidgetFormat = 'value') {
    const label = format === 'twin' ? `${dashboardSystemNames[system]} — 3D Digital Twin`
      : format === 'health' ? (thai ? 'สถานะอุปกรณ์และ MQTT' : 'Equipment & MQTT Diagnostics')
      : format === 'line' ? `${widget.label} (${thai ? 'กราฟสด' : 'Live Stream'})`
      : widget.label;
    setCustomWidgets(current => [...current, { ...widget, label }]);
    setSelected(current => [...current, widget.id]);
    setFormats(current => ({ ...current, [widget.id]: format }));
  }

  const controls: WidgetControls = {
    onDrop(id, target, after) {
      setSelected(current => {
        if (id === target || !current.includes(id) || !current.includes(target)) return current;
        const next = current.filter(widget => widget !== id);
        next.splice(next.indexOf(target) + Number(after), 0, id);
        return next;
      });
    },
    onMove(id, offset) {
      setSelected(current => {
        const from = current.indexOf(id);
        const to = from + offset;
        if (from < 0 || to < 0 || to >= current.length) return current;
        const next = [...current];
        [next[from], next[to]] = [next[to], next[from]];
        return next;
      });
    },
    onResize(id, size) {
      setAppearances(current => ({ ...current, [id]: { ...current[id], size, columns: undefined, height: undefined } }));
    },
    onResizeDimensions(id, dimensions) {
      setAppearances(current => ({ ...current, [id]: { ...current[id], ...dimensions } }));
    },
    onFormatChange(id, format) {
      setFormats(current => ({ ...current, [id]: format }));
    },
    onAppearanceChange(id, appearance) {
      setAppearances(current => ({ ...current, [id]: appearance }));
    },
    onRemove(id) {
      setSelected(current => current.filter(widget => widget !== id));
    },
  };

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const included = selected.filter(id => allIds.includes(id));
    const savedFormats: WidgetFormats = {};
    const savedAppearances: WidgetAppearances = {};
    for (const id of allIds) {
      if (formats[id] !== undefined) savedFormats[id] = formatFor(id, formats[id], customWidgets);
      const appearance = normalizeAppearance(appearances[id]);
      if (appearance) savedAppearances[id] = appearance;
    }
    setFailed(!onSave({ name: trimmed, system, widgets: included, formats: savedFormats, appearances: savedAppearances, customWidgets }));
  }

  return <form className="dashboard-editor" onSubmit={submit}>
    <DashboardToolbar {...toolbar} system={system} title={thai ? 'แดชบอร์ดใหม่' : 'New Dashboard'}
      nameInput={{ value: name, onChange: setName, autoFocus: Boolean(focusName) }}
      onSystemChange={setSystem} editing={editing} onBack={onBack} onEdit={() => setEditing(current => !current)}
      onAdd={() => setLibraryOpen(true)} canSave={Boolean(name.trim())} onCancel={layout ? onCancel : undefined} />
    {libraryOpen && <WidgetLibrary language={language} system={system} onAdd={addWidget} onClose={() => setLibraryOpen(false)} />}
    {failed && <p role="alert" className="dashboard-note">
      {thai ? 'บันทึกแดชบอร์ดไม่ได้ กรุณาตรวจสอบพื้นที่จัดเก็บของเบราว์เซอร์' : 'Could not save the dashboard. Check your browser storage.'}
    </p>}
    <DashboardWidgets layout={{ id: layout?.id ?? '', name, system, widgets: selected, customWidgets, formats, appearances }}
      language={language} range={range} mqttStatus={mqttStatus} controls={editing ? controls : undefined} />
  </form>;
}

function loadDashboardIds(key: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function DeleteDashboardDialog({ name, language, onClose, onConfirm }: {
  name: string;
  language: Language;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const thai = language === 'th';

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    cancelRef.current?.focus();
  }, []);

  return <dialog ref={dialogRef} className="dashboard-delete-dialog"
    aria-labelledby="dashboard-delete-title" aria-describedby="dashboard-delete-description" onClose={onClose}>
    <h2 id="dashboard-delete-title">{thai ? 'ลบแดชบอร์ด?' : 'Delete dashboard?'}</h2>
    <p id="dashboard-delete-description">
      {thai ? `ต้องการลบแดชบอร์ด “${name}” หรือไม่?` : `Are you sure you want to delete “${name}”?`}
    </p>
    <div className="dashboard-delete-actions">
      <button ref={cancelRef} type="button" onClick={() => dialogRef.current?.close()}>{thai ? 'ไม่' : 'No'}</button>
      <button type="button" className="dashboard-delete-confirm" onClick={() => {
        dialogRef.current?.close();
        onConfirm();
      }}>{thai ? 'ใช่' : 'Yes'}</button>
    </div>
  </dialog>;
}

export function Dashboard({ language, userId, mqttStatus }: { language: Language; userId: string; mqttStatus: MqttStatus }) {
  const recentKey = 'faabric.dashboards.recent.v1.' + userId;
  const [system, setSystem] = useState<DashboardSystem>('edi');
  const [range, setRange] = useState<DashboardRange>('live');
  const [recent, setRecent] = useState(() => loadDashboardIds(recentKey).slice(0, 50));
  const pinnedKey = 'faabric.dashboards.pinned.v1.' + userId;
  const [pinned, setPinned] = useState(() => loadDashboardIds(pinnedKey));
  const [layouts, setLayouts] = useState(() => loadDashboards(userId));
  const [view, setView] = useState<View>({ page: 'list' });
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<DashboardLayout | null>(null);
  const thai = language === 'th';

  function savePins(next: string[]) {
    setPinned(next);
    try {
      localStorage.setItem(pinnedKey, JSON.stringify(next));
    } catch {
      // Keep pins for this session when browser storage is unavailable.
    }
  }

  function openDashboard(layout: DashboardLayout) {
    const next = [layout.id, ...recent.filter(id => id !== layout.id)].slice(0, 50);
    setRecent(next);
    try {
      localStorage.setItem(recentKey, JSON.stringify(next));
    } catch {
      // Keep recent ordering for this session if browser storage is unavailable.
    }
    setSystem(layout.system ?? 'edi');
    setRange('live');
    setView({ page: 'dashboard', layout });
  }

  function save(draft: Omit<DashboardLayout, 'id'>) {
    try {
      const id = view.page === 'edit' ? view.layout.id
        : makeDashboardId();
      const layout = { ...draft, id, updatedAt: Date.now() };
      setLayouts(saveDashboard(userId, layout));
      openDashboard(layout);
      return true;
    } catch {
      return false;
    }
  }

  function remove(layout: DashboardLayout) {
    if (!canDeleteDashboard(layout.id)) return;
    try {
      setLayouts(deleteDashboard(userId, layout.id));
      if (pinned.includes(layout.id)) savePins(pinned.filter(id => id !== layout.id));
      setDeleteFailed(false);
      setView({ page: 'list' });
    } catch {
      setDeleteFailed(true);
    }
  }

  const showList = () => {
    setDeleteFailed(false);
    setLayouts(loadDashboards(userId));
    setView({ page: 'list' });
  };

  const deleteDialog = pendingDelete && <DeleteDashboardDialog name={pendingDelete.name} language={language}
    onClose={() => setPendingDelete(null)} onConfirm={() => {
      setPendingDelete(null);
      remove(pendingDelete);
    }} />;

  if (view.page === 'list') return <div className="dashboard-workspace dashboard-workspace--launcher">
    <DashboardLauncher language={language} layouts={layouts} recent={recent} pinned={pinned}
      onTogglePin={id => savePins(pinned.includes(id) ? pinned.filter(item => item !== id) : [...pinned, id])}
      onOpen={openDashboard} onRemove={setPendingDelete} deleteFailed={deleteFailed} onCreate={(template, blankSystem) => {
        setSystem(template === 'blank' ? (blankSystem ?? system) : template);
        setRange('live');
        setView({ page: 'create', template });
      }} />
    {deleteDialog}
  </div>;

  const toolbar: ToolbarContext = { language, system, mqttStatus, range, onRangeChange: setRange };
  return <section className="dashboard-workspace dashboard-readings">
    {view.page === 'dashboard' && <>
      <DashboardToolbar {...toolbar} title={view.layout.name} editing={false} onBack={showList}
        onEdit={() => setView({ page: 'edit', layout: view.layout })}
        onRename={() => setView({ page: 'edit', layout: view.layout, focusName: true })}
        onSystemChange={initialSystem => setView({ page: 'edit', layout: view.layout, initialSystem })}
        onAdd={() => setView({ page: 'edit', layout: view.layout, openLibrary: true })}
        onDelete={canDeleteDashboard(view.layout.id) ? () => setPendingDelete(view.layout) : undefined} />
      {deleteFailed && <p role="alert" className="dashboard-note">
        {thai ? 'ลบแดชบอร์ดไม่ได้ กรุณาลองใหม่' : 'Could not delete the dashboard. Please try again.'}
      </p>}
      <DashboardWidgets layout={view.layout} language={language} range={range} mqttStatus={mqttStatus} />
    </>}
    {view.page === 'create' && <DashboardEditor template={view.template} toolbar={toolbar} onBack={showList} onCancel={showList} onSave={save} />}
    {view.page === 'edit' && <DashboardEditor layout={view.layout} toolbar={toolbar} openLibrary={view.openLibrary} focusName={view.focusName}
      initialSystem={view.initialSystem} onBack={showList}
      onCancel={() => setView({ page: 'dashboard', layout: view.layout })} onSave={save} />}
    {deleteDialog}
  </section>;
}
