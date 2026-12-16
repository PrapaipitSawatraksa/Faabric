import { useEffect, useLayoutEffect, useReducer, useRef, useState, type DragEvent } from 'react';
import { Canvas } from '@react-three/fiber';
import { Plane, Raycaster, Vector2, Vector3, type Camera, type Group } from 'three';
import type { Theme } from '../../shared/ThemeToggle';
import type { Language } from '../../shared/i18n';
import { worldPort } from './ScenePipes';
import { DesignScene, type CameraAction, type ChangeTransform } from './DesignScene';
import { catalog, categories, dragType, floorSize, importedRoles, isImportedRole, isWaterTankKind, type CameraView, type Category, type Equipment, type EquipmentKind, type ModelAsset, type PortOffsets, type ToolMode, type Triple } from './catalog';
import { equipmentImages } from './equipmentImages';
import { maxDesignNameLength, maxProjectBytes, removeSavedDesign, restoreDesignWorkspace, saveDesign, type DesignData, type SavedDesign } from './designProject';
import { availablePorts, orderPipeEndpoints, pipeKey, portDirection, portPosition, type Port, type PortEndpoint } from './pipeConnections';
import { canAttachRoute, extendRoute, maxPipeRoutes, maxRoutePoints, snapPipePoint, type GridPoint } from './pipeRoutes';
import { exportGlb, importGlb, maxGlbBytes, readPortableDesign, writePortableDesign } from './designGlb';
import { createDesignHistory, designHistoryReducer } from './designHistory';
import { defaultTankTransparency } from './tankShell';
import { useTankShell } from './useTankShell';
import './design-mode.css';

const tools = [
  { id: 'translate', th: 'ย้าย', en: 'Move', icon: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3' },
  { id: 'rotate', th: 'หมุน', en: 'Rotate', icon: 'M20 8a8 8 0 1 0 0 8M20 3v5h-5' },
  { id: 'scale', th: 'ปรับขนาด', en: 'Scale', icon: 'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6' },
] as const;

const icons = {
  reset: 'M3 10a9 9 0 1 1 2 8M3 4v6h6',
  snap: 'M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3',
  lock: 'M7 11V7a5 5 0 0 1 10 0v4m-12 0h14v10H5zM12 15v2',
  unlock: 'M7 11V7a5 5 0 0 1 9.6-2m-11.6 6h14v10H5zM12 15v2',
  fit: 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M12 9v6m-3-3h6',
  zoomIn: 'M21 21l-5-5M11 7v8m-4-4h8M19 11a8 8 0 1 0-16 0 8 8 0 0 0 16 0Z',
  zoomOut: 'M21 21l-5-5M7 11h8M19 11a8 8 0 1 0-16 0 8 8 0 0 0 16 0Z',
  cube: 'm12 2 9 5v10l-9 5-9-5V7l9-5Zm0 20V12m-9-5 9 5 9-5',
  grid: 'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18m6-18v18',
  flow: 'M12 2C9 6 5 11 5 15a7 7 0 0 0 14 0c0-4-4-9-7-13ZM8 16a4 4 0 0 0 4 3',
  panel: 'M3 4h18v16H3zM14 4v16m3-11h1m-1 5h1',
  draw: 'm14 6 4 4M3 21l5-1L21 7l-4-4L4 16l-1 5Z',
  connect: 'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2m2 6a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2',
  upload: 'M12 16V3M7 8l5-5 5 5M3 15v6h18v-6',
  folder: 'M3 7V5a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v2M3 7v11a2 2 0 0 0 2 2h13a2 2 0 0 0 2-1.5l2-7.5a1 1 0 0 0-1-1H7l-4 8',
  download: 'M12 3v13m-5-5 5 5 5-5M3 16v5h18v-5',
  save: 'M3 3h15l3 3v15H3V3Zm4 0v7h10V3M7 21v-7h10v7',
  search: 'M21 21l-5-5M18 10a8 8 0 1 0-16 0 8 8 0 0 0 16 0Z',
  chevron: 'm6 9 6 6 6-6',
  tank: 'M5 6c0-4 14-4 14 0v12c0 4-14 4-14 0V6Zm0 0c0 4 14 4 14 0M5 12c0 4 14 4 14 0',
  compressor: 'M3 6h18v12H3zM15 6v12M7 9h4v6H7z',
  check: 'm5 12 4 4L19 6',
  close: 'M5 5l14 14M19 5 5 19',
  undo: 'M9 4 3 10l6 6m-6-6h12a5 5 0 0 1 0 10h-3',
  redo: 'm15 4 6 6-6 6m6-6H9a5 5 0 0 0 0 10h3',
} as const;

function DesignIcon({ path }: { path: string }) {
  return <svg className="design-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={path} />
  </svg>;
}

const views = [
  { id: 'front', th: 'ด้านหน้า', en: 'Front' },
  { id: 'side', th: 'ด้านข้าง', en: 'Side' },
  { id: 'top', th: 'ด้านบน', en: 'Top' },
] as const;

const fields = [
  { id: 'position', th: 'ตำแหน่ง', en: 'Position' },
  { id: 'rotation', th: 'การหมุน (°)', en: 'Rotation (°)' },
  { id: 'scale', th: 'สเกล (×)', en: 'Scale (×)' },
] as const;

const floor = new Plane(new Vector3(0, 1, 0), 0);

function makeDesignId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), part => part.toString(16).padStart(8, '0')).join('');
}

const equipmentGroups = [
  { id: 'storage', th: 'ถังและภาชนะ', en: 'Tanks & storage', matches: (kind: EquipmentKind) =>
    isWaterTankKind(kind) || kind === 'tank' || kind === 'tank3q' || kind === 'ediTapWater' || kind === 'airTank' },
  { id: 'treatment', th: 'กรองและผลิตน้ำ', en: 'Water treatment', matches: (kind: EquipmentKind) =>
    kind === 'filter' || kind === 'ro' || kind === 'edi' },
  { id: 'machines', th: 'ปั๊มและเครื่องอัดลม', en: 'Pumps & compressors', matches: (kind: EquipmentKind) =>
    kind === 'pump' || kind === 'compressor' },
  { id: 'controls', th: 'วาล์วและเซนเซอร์', en: 'Valves & sensors', matches: (kind: EquipmentKind) =>
    kind === 'valve' || kind === 'sensor' },
  { id: 'layout', th: 'ท่อและพื้นที่', en: 'Pipes & zones', matches: (kind: EquipmentKind) =>
    kind === 'pipe' || kind === 'zone' },
] as const;
type EquipmentGroup = typeof equipmentGroups[number]['id'];

const equipmentTags: Partial<Record<EquipmentKind, readonly [string, string]>> = {
  tank: ['กักเก็บ', 'Storage'],
  tank3q: ['ความจุ 3Q', '3Q Cap'],
  ediTapWater: ['น้ำป้อน', 'Feed'],
  filter: ['สารกรอง', 'Media'],
  ro: ['เมมเบรน', 'Membrane'],
  edi: ['โมดูล', 'Module'],
  pump: ['แรงดัน', 'Pressure'],
  valve: ['ควบคุม', 'Control'],
  sensor: ['ตรวจวัด', 'Measure'],
  pipe: ['ข้อต่อ', 'Fittings'],
  compressor: ['อัดอากาศ', 'Compression'],
  airTank: ['พักลม', 'Storage'],
  zone: ['พื้นที่', 'Area'],
};

const pipePalette = [
  '#be59a7', '#e1a6cd', '#a8ebf4', '#12a4de', '#087cc2', '#0eb6c6',
  '#27c8bd', '#008a23', '#14b31b', '#7fbe24', '#b6d526', '#cbe68b',
  '#fff7a1', '#ffed13', '#ffcb24', '#ff9a15', '#fa8974', '#ff6510',
  '#ff4d0e', '#ff1b0a', '#e90012', '#f4849f', '#ffa4bb', '#facbd5',
];

function ModelNameEditor({ name, label, onRename }: {
  name: string;
  label: string;
  onRename: (name: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  return <h3 className="design-model-name">
    {editing ? <input type="text" autoFocus maxLength={80} aria-label={label} defaultValue={name}
      onFocus={event => event.currentTarget.select()}
      onBlur={event => {
        const nextName = event.currentTarget.value.trim();
        if (nextName !== name) onRename(nextName);
        setEditing(false);
      }}
      onKeyDown={event => {
        if (event.key !== 'Enter' && event.key !== 'Escape') return;
        event.preventDefault();
        if (event.key === 'Escape') event.currentTarget.value = name;
        event.currentTarget.blur();
      }} /> : <button type="button" title={label} aria-label={label + ': ' + name} onClick={() => setEditing(true)}>
      {name}
    </button>}
  </h3>;
}

function PipeColorPicker({ language, color, onChange }: {
  language: Language;
  color?: string;
  onChange: (color: string) => void;
}) {
  const isThai = language === 'th';
  const currentColor = (color ?? '#4cc8ed').toLowerCase();

  return <fieldset className="design-pipe-color">
    <legend>{isThai ? 'สีท่อ' : 'Pipe color'}</legend>
    <div className="design-pipe-palette">
      {pipePalette.map(swatch => (
        <button key={swatch} type="button" title={swatch}
          aria-label={(isThai ? 'เลือกสีท่อ ' : 'Choose pipe color ') + swatch}
          aria-pressed={currentColor === swatch}
          style={{ backgroundColor: swatch }}
          onClick={() => onChange(swatch)} />
      ))}
    </div>
    <label className="design-pipe-custom-color">
      <input type="color" value={currentColor} onChange={event => onChange(event.currentTarget.value)} />
      {isThai ? 'เลือกสีอื่น' : 'Custom color'}
    </label>
  </fieldset>;
}

export function DesignMode({ language, theme, onOpenSimulation }: {
  language: Language;
  theme: Theme;
  onOpenSimulation?: (id: string) => void;
}) {
  const [libraryOpen, setLibraryOpen] = useState(true);
  const [message, setMessage] = useState('');
  const fileDragDepth = useRef(0);
  const [fileOverViewport, setFileOverViewport] = useState(false);
  const glbInput = useRef<HTMLInputElement>(null);
  const exportContent = useRef<Group>(null);
  const [pendingModel, setPendingModel] = useState<{ asset: ModelAsset; portOffsets: PortOffsets } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [category, setCategory] = useState<Category>('edi');
  const [viewportHeight, setViewportHeight] = useState<number>();
  const viewportElement = useRef<HTMLDivElement>(null);
  const resizeGesture = useRef<{ pointerId: number; y: number; height: number } | null>(null);
  const [openCategory, setOpenCategory] = useState<Category | null>('edi');
  const [initial] = useState(restoreDesignWorkspace);
  const [designs, setDesigns] = useState<SavedDesign[]>(initial.designs);
  const [designToDelete, setDesignToDelete] = useState<SavedDesign | null>(null);
  const [deleteError, setDeleteError] = useState(false);
  const [designId, setDesignId] = useState<string | null>(initial.active?.id ?? null);
  const [name, setName] = useState(initial.active?.name ?? '');
  const [nameError, setNameError] = useState('');
  const [renameDraft, setRenameDraft] = useState<string | null>(null);
  const [history, dispatchHistory] = useReducer(designHistoryReducer, initial, createDesignHistory);
  const { items, pipes, routes } = history.present;
  const [draftFrom, setDraftFrom] = useState<PortEndpoint | null>(null);
  const [previewFlow, setPreviewFlow] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [draft, setDraft] = useState<GridPoint[]>([]);
  const rightDrawGesture = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const suppressDrawMenuUntil = useRef(0);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [connectMode, setConnectMode] = useState(false);
  const [from, setFrom] = useState<PortEndpoint | null>(null);
  const [selectedPipeId, setSelectedPipeId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [placing, setPlacing] = useState<EquipmentKind | null>(null);
  const [mode, setMode] = useState<ToolMode>('translate');
  const [view, setView] = useState<CameraView>('perspective');
  const [viewRevision, setViewRevision] = useState(0);
  const [cameraAction, setCameraAction] = useState<{ kind: CameraAction } | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const pipeSizeGesture = useRef<symbol>();
  const colorGesture = useRef<symbol>();
  const transparencyGesture = useRef<symbol>();
  const [inspectorTab, setInspectorTab] = useState<'properties' | 'ports'>('properties');
  const [grid, setGrid] = useState(true);
  const [snap, setSnap] = useState(false);
  const [equipmentGroup, setEquipmentGroup] = useState<EquipmentGroup | null>(null);
  const [equipmentQuery, setEquipmentQuery] = useState('');
  const nextId = useRef(items.reduce((max, item) => Math.max(max, Number(item.id)), 0) + 1);
  const saved = useRef({ items: initial.active || items.length === 0 ? items : [], pipes, routes, name });
  const current = useRef({ items, pipes, routes, name, draft });
  const nameInput = useRef<HTMLInputElement>(null);
  const viewMenu = useRef<HTMLDivElement>(null);
  const fileMenu = useRef<HTMLDetailsElement>(null);
  const openDialog = useRef<HTMLDialogElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const cancelDeleteButton = useRef<HTMLButtonElement>(null);
  const closeOpenButton = useRef<HTMLButtonElement>(null);
  const sceneHeader = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const header = sceneHeader.current;
    const layout = header?.closest<HTMLElement>('.design-layout');
    if (!header || !layout) return;

    const updateHeight = () => {
      layout.style.setProperty('--design-scene-header-height', header.offsetHeight + 'px');
    };

    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  const importInput = useRef<HTMLInputElement>(null);
  current.current = { items, pipes, routes, name, draft };
  const camera = useRef<Camera | null>(null);
  const isThai = language === 'th';
  const selected = items.find(item => item.id === selectedId);
  const [mouseScale, setMouseScale] = useState<{ id: string; initial: Triple } | null>(null);
  const [scalePreview, setScalePreview] = useState<Triple | null>(null);
  const lastMouse = useRef<{ x: number; y: number }>();
  const canvasItems = mouseScale && scalePreview
    ? items.map(item => item.id === mouseScale.id ? { ...item, scale: scalePreview } : item)
    : items;

  const hasTankShell = useTankShell(selected);
  const transparency = selected?.shellTransparency ?? (hasTankShell ? defaultTankTransparency : 0);
  const transparencyLabel = hasTankShell
    ? (isThai ? 'ความโปร่งใสของผนังถัง' : 'Tank wall transparency')
    : (isThai ? 'ความโปร่งใสของโมเดล' : 'Model transparency');

  const selectedHasPipes = Boolean(selected && (
    pipes.some(pipe => pipe.from === selected.id || pipe.to === selected.id) ||
    routes.some(route => route.from === selected.id || route.to === selected.id)
  ));

  const connectedCount = pipes.length + routes.filter(route => route.from && route.to).length;
  const selectedRoute = routes.find(route => route.id === selectedRouteId);
  const selectedPipe = pipes.find(pipe => pipeKey(pipe.from, pipe.fromPort) === selectedPipeId);

  function startDrawing(point?: Vector3) {
    if (routes.length >= maxPipeRoutes) {
      setMessage(isThai ? 'แบบนี้มีแนวท่อครบจำนวนสูงสุดแล้ว' : 'This design has reached the pipe route limit.');
      return;
    }
    selectItem(null);
    setConnectMode(false);
    setFrom(null);
    setDrawing(true);
    setDraftFrom(null);
    setDraft(point ? [snapPipePoint(point.x, point.z)] : []);
    setMessage('');
  }

  function cancelDrawing() {
    setDrawing(false);
    setDraftFrom(null);
    setDraft([]);
    setMessage('');
  }

  function addRoutePoint(point: Vector3) {
    const next = extendRoute(draft, snapPipePoint(point.x, point.z));
    if (next.length > maxRoutePoints) {
      setMessage(isThai ? 'แนวท่อนี้ยาวถึงขีดจำกัดแล้ว กดจบแนวท่อเพื่อเริ่มแนวใหม่' : 'This route has reached the point limit. Finish it to start another.');
      return;
    }
    setDraft(next);
    setMessage('');
  }

  function finishDrawing(target?: PortEndpoint) {
    if (draft.length < 2 && !(target && draftFrom && draft.length === 1)) return;
    const source = draftFrom?.id;
    if (!canAttachRoute(items, pipes, routes, source, target?.id, draftFrom?.port, target?.port)) return;
    const id = makeDesignId();
    editDesign(scene => ({ ...scene, routes: [...scene.routes, { id, points: draft, from: source, to: target?.id, fromPort: draftFrom?.port, toPort: target?.port }] }));
    cancelDrawing();
    setSelectedRouteId(id);
    setInspectorOpen(true);
    setMessage(target
      ? (isThai ? 'ต่อ OUT ถึง IN ครบแล้ว' : 'Pipe connected from OUT to IN.')
      : (isThai ? 'วางแนวท่อแล้ว ปลายท่อยังเปิดอยู่' : 'Pipe route placed with open ends.'));
  }

  function selectDrawPort(item: Equipment, port: Port) {
    if (portDirection(port) === 'in') {
      if (draftFrom) finishDrawing({ id: item.id, port });
      return;
    }
    if (draft.length || !canAttachRoute(items, pipes, routes, item.id, undefined, port)) return;
    const point = worldPort(item, port);
    if (!point) return;
    setDraftFrom({ id: item.id, port });
    setDraft([snapPipePoint(point.x, point.z)]);
    setMessage('');
  }

  function finishDraftFirst() {
    if (draft.length < 1) return true;
    setMessage(isThai ? 'กดจบแนวท่อหรือยกเลิกก่อน' : 'Finish or cancel the current pipe route first.');
    return false;
  }

  function labelItem(id: string) {
    const item = items.find(entry => entry.id === id);
    return item ? item.displayName ?? (item.modelAsset?.name ?? catalog[item.kind][language]) + ' #' + id : '#' + id;
  }

  function selectPort(id: string, port: Port) {
    if (from && portDirection(from.port) !== portDirection(port)) {
      connectPorts(from, { id, port });
      return;
    }
    setConnectMode(true);
    setFrom(current => current?.id === id && current.port === port ? null : { id, port });
    setMessage('');
  }

  function connectPorts(first: PortEndpoint, second: PortEndpoint) {
    const endpoints = orderPipeEndpoints(first, second);
    if (!endpoints) {
      setFrom(null);
      setMessage(isThai ? 'เชื่อมพอร์ต OUT กับพอร์ต IN' : 'Connect an OUT port to an IN port.');
      return;
    }
    const [source, target] = endpoints;
    if (!canAttachRoute(items, pipes, routes, source.id, target.id, source.port, target.port)) {
      setMessage(isThai ? 'เชื่อมไม่ได้ กรุณาเลือกจุด IN ที่ว่างและไม่ต่อวน' : 'Choose a free IN port that does not create a loop.');
      return;
    }
    editDesign(scene => ({ ...scene, pipes: [...scene.pipes, { from: source.id, to: target.id, fromPort: source.port, toPort: target.port }] }));
    setFrom(null);
    setMessage(isThai ? 'เชื่อมท่อแล้ว' : 'Pipe connected.');
  }

  function place(kind: EquipmentKind, point: Vector3, asset = pendingModel) {
    if (kind === 'custom' && !asset) return;
    const modelAsset = kind === 'custom' && asset ? { modelAsset: asset.asset, portOffsets: asset.portOffsets } : {};
    const id = String(nextId.current++);
    const [x, z] = snap ? snapPipePoint(point.x, point.z) : [point.x, point.z];
    const item: Equipment = { id, kind, ...modelAsset, position: [x, 0, z], rotation: [0, 0, 0], scale: [1, 1, 1] };
    editDesign(scene => ({ ...scene, items: [...scene.items, item] }));
    setMode('translate');
    selectItem(id);
  }

  function selectItem(id: string | null) {
    if (id) {
      if (id !== selectedId) setInspectorTab('properties');
      setInspectorOpen(true);
    }
    setSelectedId(id);
    setPendingModel(null);
    setSelectedPipeId(null);
    setSelectedRouteId(null);
    setPlacing(null);
  }

  function replaceProject(next: DesignData, design?: SavedDesign) {
    if (hasUnsavedChanges() && !window.confirm(isThai
      ? 'แบบนี้มีการแก้ไขที่ยังไม่ได้บันทึก ต้องการเปลี่ยนแบบหรือไม่?'
      : 'Replace the current design and discard unsaved changes?')) return false;
    loadProject(next, design);
    return true;
  }

  function hasUnsavedChanges() {
    return current.current.items !== saved.current.items || current.current.pipes !== saved.current.pipes ||
      current.current.routes !== saved.current.routes || current.current.draft.length > 0 || current.current.name !== saved.current.name;
  }

  function loadProject(next: DesignData, design?: SavedDesign) {
    const nextName = design?.name ?? '';
    setDesignId(design?.id ?? null);
    setName(nextName);
    setRenameDraft(null);
    setNameError('');
    if (design || next.items.length === 0 && next.routes.length === 0) saved.current = { ...next, name: nextName };
    dispatchHistory({ type: 'reset', scene: next });
    setPreviewFlow(false);
    cancelDrawing();
    setConnectMode(false);
    setFrom(null);
    nextId.current = next.items.reduce((max, item) => Math.max(max, Number(item.id)), 0) + 1;
    setMode('translate');
    selectItem(null);
  }

  function confirmDeleteDesign() {
    if (!designToDelete) return;

    try {
      const result = removeSavedDesign(designToDelete.id, designId);
      setDesigns(result.designs);
      if (designId === designToDelete.id) {
        loadProject(result.active ?? { items: [], pipes: [], routes: [] }, result.active ?? undefined);
      }
      setMessage('');
      deleteDialog.current?.close();
      closeOpenButton.current?.focus();
    } catch {
      setDeleteError(true);
    }
  }

  async function importProject(file: File) {
    setImporting(true);
    try {
      if (file.size > maxProjectBytes) throw new Error('Design file is too large');
      if (replaceProject(await readPortableDesign(await file.text()))) {
        setMessage(isThai ? 'นำเข้าแบบแล้ว' : 'Design imported.');
      }
    } catch {
      setMessage(isThai ? 'นำเข้า JSON ไม่ได้ กรุณาใช้ไฟล์ส่งออกจาก Design Mode ขนาดไม่เกิน 160 MB ที่มีโมเดลครบ' : 'Choose a Design Mode export JSON up to 160 MB with all models embedded.');
    } finally {
      setImporting(false);
    }
  }

  async function importModel(file: File, point?: Vector3) {
    if (importing || exporting || !finishDraftFirst()) return;
    if (!/\.glb$/i.test(file.name)) {
      setMessage(isThai ? 'กรุณาเลือกไฟล์ .glb' : 'Choose a .glb file.');
      return;
    }
    if (file.size > maxGlbBytes) {
      setMessage(isThai ? 'ไฟล์ GLB ต้องไม่เกิน 100,000 kB ต่อไฟล์' : 'GLB files must be 100,000 kB or smaller.');
      return;
    }
    setImporting(true);
    setMessage(isThai ? 'กำลังนำเข้าโมเดล…' : 'Importing model…');
    try {
      const model = await importGlb(file);
      cancelDrawing();
      setConnectMode(false);
      setFrom(null);
      if (point) {
        place('custom', point, model);
        setMessage(isThai ? 'วางโมเดล GLB แล้ว' : 'GLB model placed.');
      } else {
        selectItem(null);
        setPendingModel(model);
        setPlacing('custom');
        setMessage(isThai ? 'คลิกบนพื้นเพื่อวางโมเดล GLB' : 'Click the floor to place the GLB model.');
      }
    } catch {
      setMessage(isThai ? 'เปิด GLB ไม่ได้ ใช้ไฟล์ GLB 2.0 ที่ฝังทรัพยากร ขนาดไม่เกิน 100,000 kB'
        : 'Could not open GLB. Use a self-contained GLB 2.0 up to 100,000 kB.');
    } finally {
      setImporting(false);
    }
  }

  function downloadDesign(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function exportProject() {
    if (!finishDraftFirst()) return;
    setExporting(true);
    try {
      const json = await writePortableDesign({ items, pipes, routes });
      downloadDesign(new Blob([json], { type: 'application/json' }), 'faabric-design.json');
      setMessage(isThai ? 'ส่งออกแบบเป็นไฟล์ JSON แล้ว' : 'Design exported as JSON.');
    } catch {
      setMessage(isThai ? 'ส่งออก JSON ไม่ได้ ตรวจว่าไฟล์โมเดลยังอยู่และขนาดรวมไม่เกิน 160 MB'
        : 'Could not export JSON. Check the models are available and the package is under 160 MB.');
    } finally {
      setExporting(false);
    }
  }

  async function exportSceneGlb() {
    if (!finishDraftFirst() || !exportContent.current) return;
    setExporting(true);
    try {
      const glb = await exportGlb(exportContent.current);
      downloadDesign(new Blob([glb], { type: 'model/gltf-binary' }), 'faabric-design.glb');
      setMessage(isThai ? 'ส่งออกฉากเป็น GLB แล้ว' : 'Scene exported as GLB.');
    } catch {
      setMessage(isThai ? 'ส่งออก GLB ไม่ได้ ตรวจว่าโมเดลทั้งหมดโหลดเสร็จแล้ว' : 'Could not export GLB. Check all models are loaded.');
    } finally {
      setExporting(false);
    }
  }

  function saveProject() {
    if (!finishDraftFirst()) return;
    const trimmed = (renameDraft ?? name).trim();
    if (!trimmed) {
      setNameError(isThai ? 'ตั้งชื่อแบบก่อนบันทึก' : 'Enter a name before saving.');
      setRenameDraft(renameDraft ?? name);
      nameInput.current?.focus();
      return;
    }

    try {
      const id = designId ?? makeDesignId();
      const nextDesigns = saveDesign({ id, name: trimmed, items, pipes, routes });
      if (!nextDesigns) {
        setNameError(isThai ? 'ชื่อนี้มีแบบที่บันทึกไว้แล้ว' : 'A saved design already uses this name.');
        setRenameDraft(renameDraft ?? name);
        nameInput.current?.focus();
        return;
      }
      setDesigns(nextDesigns);
      setDesignId(id);
      setName(trimmed);
      setRenameDraft(null);
      saved.current = { items, pipes, routes, name: trimmed };
      setNameError('');
      setMessage('');
    } catch {
      setMessage(isThai ? 'บันทึกแบบไม่ได้' : 'Could not save the design.');
    }
  }

  function floorPoint(event: DragEvent<HTMLDivElement>) {
    if (!camera.current) return null;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const pointer = new Vector2(2 * (event.clientX - rect.left) / rect.width - 1, 1 - 2 * (event.clientY - rect.top) / rect.height);
    const caster = new Raycaster();
    caster.setFromCamera(pointer, camera.current);
    const point = caster.ray.intersectPlane(floor, new Vector3());
    return point && Math.abs(point.x) <= floorSize / 2 && Math.abs(point.z) <= floorSize / 2 ? point : null;
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    fileDragDepth.current = 0;
    setFileOverViewport(false);
    if (importing || exporting) return;

    const files = event.dataTransfer.files;
    if (files.length > 0) {
      if (files.length !== 1) {
        setMessage(isThai ? 'ลากไฟล์ GLB มาวางทีละไฟล์' : 'Drop one GLB file at a time.');
        return;
      }
      void importModel(files[0], floorPoint(event) ?? undefined);
      return;
    }

    const kind = event.dataTransfer.getData(dragType);
    if (kind === 'custom' || !Object.hasOwn(catalog, kind)) return;
    const point = floorPoint(event);
    if (!point || !finishDraftFirst()) return;
    if (kind === 'pipe') startDrawing(point);
    else {
      cancelDrawing();
      place(kind as EquipmentKind, point);
    }
  }

  function editDesign(update: (scene: DesignData) => DesignData, gesture?: symbol) {
    dispatchHistory({ type: 'edit', update, gesture });
  }

  function changeItem(item: Equipment) {
    editDesign(scene => ({
      ...scene, items: scene.items.map(existing => existing.id === item.id ? { ...item, locked: existing.locked } : existing),
    }));
  }

  function setModelLocks(locked: boolean, id?: string) {
    editDesign(scene => ({
      ...scene,
      items: scene.items.map(item => (id === undefined || item.id === id) && Boolean(item.locked) !== locked
        ? { ...item, locked: locked || undefined } : item),
    }));
  }

  function changePipeBend(type: 'route' | 'pipe', id: string, points: GridPoint[]) {
    editDesign(scene => type === 'route' ? {
      ...scene, routes: scene.routes.map(route => route.id === id ? { ...route, points } : route),
    } : {
      ...scene, pipes: scene.pipes.map(pipe => pipeKey(pipe.from, pipe.fromPort) === id
        ? { ...pipe, bend: undefined, waypoints: points } : pipe),
    });
  }

  const changeTransform: ChangeTransform = (id, field, values, gesture) => {
    editDesign(scene => {
      const item = scene.items.find(entry => entry.id === id);
      if (!item || item.locked || values.every((value, index) => Math.abs(value - item[field][index]) < 1e-8)) return scene;
      return { ...scene, items: scene.items.map(entry => entry === item ? { ...item, [field]: values } : entry) };
    }, gesture);
  };

  const historyLocked = importing || exporting || draft.length > 0;
  useEffect(() => {
    if (!mouseScale) return;
    let origin = lastMouse.current;
    let preview = mouseScale.initial;
    const minimum = Math.min(...mouseScale.initial.map(Math.abs).filter(value => value > 0));
    function move(event: PointerEvent) {
      if (event.pointerType !== 'mouse') return;
      origin ??= { x: event.clientX, y: event.clientY };
      const distance = (event.clientX - origin.x) - (event.clientY - origin.y);
      const factor = Math.max(0.01 / minimum, Math.exp(Math.min(8, distance / 160)));
      preview = mouseScale!.initial.map(value => value === 0 ? 0.01 : value * factor) as Triple;
      setScalePreview(preview);
    }
    function finish(commit: boolean) {
      if (commit) {
        editDesign(scene => ({
          ...scene,
          items: scene.items.map(item => item.id === mouseScale!.id && !item.locked &&
            preview.some((value, index) => value !== item.scale[index]) ? { ...item, scale: preview } : item),
        }));
      }
      setMouseScale(null);
      setScalePreview(null);
    }
    function pointerDown(event: PointerEvent) {
      if (event.button !== 0 && event.button !== 2) return;
      const canvas = event.target instanceof HTMLCanvasElement;
      if (canvas) {
        event.preventDefault();
        event.stopPropagation();
      }
      finish(canvas && event.button === 0);
    }
    function keyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' && event.key !== 'Enter') return;
      event.preventDefault();
      event.stopPropagation();
      finish(event.key === 'Enter');
    }
    function cancel() { finish(false); }
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerdown', pointerDown, true);
    window.addEventListener('keydown', keyDown, true);
    window.addEventListener('blur', cancel);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', pointerDown, true);
      window.removeEventListener('keydown', keyDown, true);
      window.removeEventListener('blur', cancel);
    };
  }, [mouseScale]);


  function stepHistory(type: 'undo' | 'redo') {
    dispatchHistory({ type });
    cancelDrawing();
    setFrom(null);
    setPlacing(null);
    setPendingModel(null);
  }

  const unsaved = hasUnsavedChanges();
  const allModelsLocked = items.length > 0 && items.every(item => item.locked);
  const lockAllLabel = allModelsLocked ? (isThai ? 'ปลดล็อกทั้งหมด' : 'Unlock all') : (isThai ? 'ล็อกทั้งหมด' : 'Lock all');
  const modelLockLabel = selected?.locked ? (isThai ? 'ปลดล็อกโมเดล' : 'Unlock model') : (isThai ? 'ล็อกโมเดล' : 'Lock model');
  const projectTitle = name.trim() || 'New Project';
  const renameLabel = isThai ? 'เปลี่ยนชื่อโปรเจกต์' : 'Rename project';
  const projectStatus = unsaved
    ? (isThai ? 'ยังไม่ได้บันทึก' : 'Unsaved changes')
    : designId ? (isThai ? 'บันทึกแล้ว' : 'Saved') : (isThai ? 'แบบใหม่' : 'New design');

  function resizeViewport(height: number) {
    setViewportHeight(Math.round(Math.min(1050, Math.max(280, height))));
  }

  const normalizedQuery = equipmentQuery.trim().toLowerCase();
  const systemEquipment = categories[category].equipment;
  const matchingEquipment = systemEquipment.filter(kind =>
    [catalog[kind].th, catalog[kind].en].some(label => label.toLowerCase().includes(normalizedQuery)));
  const activeGroup = equipmentGroups.find(group => group.id === equipmentGroup);
  const visibleEquipment = activeGroup ? matchingEquipment.filter(activeGroup.matches) : matchingEquipment;

  function chooseEquipmentGroup(group: EquipmentGroup | null) {
    setEquipmentGroup(group);
    setPlacing(null);
  }

  function resetView() {
    setView('perspective');
    setViewRevision(previous => previous + 1);
  }

  function toggleDrawPipe() {
    if (drawing) cancelDrawing();
    else startDrawing();
  }

  function toggleConnectPipe() {
    if (!finishDraftFirst()) return;
    cancelDrawing();
    setConnectMode(value => !value);
    setFrom(null);
    selectItem(null);
    setMessage('');
  }

  return <section className="design-editor" data-theme={theme} aria-label="Design Mode" tabIndex={0}
    onPointerMoveCapture={event => { lastMouse.current = { x: event.clientX, y: event.clientY }; }}
    onPointerDownCapture={event => {
      lastMouse.current = { x: event.clientX, y: event.clientY };
      if (event.target instanceof HTMLCanvasElement) event.currentTarget.focus({ preventScroll: true });
    }}
    onKeyDown={event => {
      if (event.defaultPrevented || event.repeat || event.altKey ||
        (event.target instanceof Element && event.target.closest('input:not(.design-pipe-size input), textarea, select, [contenteditable], dialog'))) return;
      const key = event.key.toLowerCase();
      if (event.ctrlKey || event.metaKey) {
        if (key !== 'z' && event.code !== 'KeyZ') return;
        event.preventDefault();
        if (mouseScale) { setMouseScale(null); setScalePreview(null); }
        else if (!historyLocked) {
          if (event.shiftKey && history.future.length) stepHistory('redo');
          if (!event.shiftKey && history.past.length) stepHistory('undo');
        }
        return;
      }
      if (key === 's' || event.code === 'KeyS') {
        if (!selected || selected.locked || connectMode || drawing || historyLocked) return;
        if (!mouseScale) {
          setMode('scale');
          setMouseScale({ id: selected.id, initial: selected.scale });
        }
      }
      else if (key === 'p') toggleDrawPipe();
      else if (key === 'c') toggleConnectPipe();
      else return;
      event.preventDefault();
    }}>
    <div className="design-toolbar">
      <div className="design-tools" role="group" aria-label={isThai ? 'จัดการแบบ' : 'Project actions'}>
        <details ref={fileMenu} className="design-file-menu">
          <summary>{isThai ? 'ไฟล์แบบ' : 'Project files'}</summary>
          <div className="design-file-menu-options">
            <button type="button" disabled={importing} onClick={() => {
              if (replaceProject({ items: [], pipes: [], routes: [] })) setMessage(isThai ? 'สร้างแบบใหม่แล้ว' : 'New design created.');
            }}>New</button>
            <button type="button" aria-haspopup="dialog" disabled={importing || exporting} onClick={() => {
              if (fileMenu.current) fileMenu.current.open = false;
              openDialog.current?.showModal();
            }}><DesignIcon path={icons.folder} />{isThai ? 'เปิด (Open)' : 'Open'}</button>
            <button type="button" disabled={importing} onClick={() => importInput.current?.click()}>Import JSON</button>
            <button type="button" disabled={importing || exporting} onClick={() => void exportProject()}>Export JSON</button>
            <button type="button" disabled={importing || exporting} onClick={() => glbInput.current?.click()}>
              <DesignIcon path={icons.upload} />Import GLB
            </button>
            <button type="button" disabled={importing || exporting || items.length + routes.length === 0}
              onClick={() => void exportSceneGlb()}>
              <DesignIcon path={icons.download} />Export GLB
            </button>
          </div>
        </details>
        <input ref={glbInput} type="file" accept=".glb,model/gltf-binary" hidden onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void importModel(file);
        }} />
        <button className="design-save" type="button" disabled={importing} onClick={saveProject}><DesignIcon path={icons.save} />{isThai ? 'บันทึก' : 'Save'}</button>
        <input ref={importInput} type="file" accept=".json,application/json" hidden onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void importProject(file);
        }} />
      </div>
      <div id="design-scene-views" ref={viewMenu} className="design-view-options" {...{ popover: 'auto' }}>
        {views.map(option => <button type="button" key={option.id} aria-pressed={view === option.id} onClick={() => {
          setView(option.id);
          setViewRevision(previous => previous + 1);
          viewMenu.current?.hidePopover();
        }}>{option[language]}</button>)}
        <button type="button" disabled={connectedCount === 0} aria-pressed={previewFlow && connectedCount > 0}
          onClick={() => setPreviewFlow(value => !value)}>
          <DesignIcon path={icons.flow} />{isThai ? 'ดูน้ำไหล' : 'Preview Flow'}
        </button>
      </div>
      {onOpenSimulation && <button className="design-open-simulation" type="button" disabled={importing || !designId || unsaved}
        title={isThai ? 'บันทึกแบบก่อนเปิดใน Simulation' : 'Save the design before opening it in Simulation.'}
        onClick={() => { if (designId) onOpenSimulation(designId); }}>
        {isThai ? 'เปิดใน Simulation' : 'Open in Simulation'}
      </button>}
    </div>

    <dialog ref={openDialog} className="design-open-dialog" aria-labelledby="design-open-title"
      onClose={() => fileMenu.current?.querySelector('summary')?.focus()}>
      <div className="design-open-heading">
        <h2 id="design-open-title"><DesignIcon path={icons.folder} />{isThai ? 'เปิดโปรเจกต์' : 'Open project'}</h2>
        <button type="button" ref={closeOpenButton} className="design-open-close" aria-label={isThai ? 'ปิด' : 'Close'}
          onClick={() => openDialog.current?.close()}><DesignIcon path={icons.close} /></button>
      </div>
      {designs.length > 0 ? <ul className="design-open-list">
        {designs.map(design => <li key={design.id}>
          <button className="design-open-project" type="button" title={design.name}
            aria-current={designId === design.id ? 'true' : undefined}
            onClick={() => {
              if (designId !== design.id && !replaceProject(design, design)) return;
              setMessage('');
              openDialog.current?.close();
            }}>
            <DesignIcon path={icons.folder} /><span>{design.name}</span>
          </button>
          <button className="design-remove" type="button" aria-haspopup="dialog"
            aria-label={(isThai ? 'ลบแบบ ' : 'Delete design ') + design.name} onClick={() => {
              setDesignToDelete(design);
              setDeleteError(false);
              deleteDialog.current?.showModal();
              cancelDeleteButton.current?.focus();
            }}>
            <DesignIcon path={icons.close} />
          </button>
        </li>)}
      </ul> : <p className="design-open-empty">{isThai ? 'ยังไม่มีโปรเจกต์ที่บันทึกไว้' : 'No saved projects yet.'}</p>}
      <dialog ref={deleteDialog} className="design-delete-dialog" aria-labelledby="design-delete-title"
        aria-describedby="design-delete-description" onClose={() => setDesignToDelete(null)}>
        <h2 id="design-delete-title">{isThai ? 'ยืนยันการลบโปรเจกต์' : 'Delete project?'}</h2>
        <div id="design-delete-description">
          <p>{isThai ? `ต้องการลบ “${designToDelete?.name ?? ''}” หรือไม่?` : `Delete “${designToDelete?.name ?? ''}” from saved projects?`}</p>
          {designToDelete && designId === designToDelete.id && unsaved && <p>
            {isThai ? 'การแก้ไขที่ยังไม่ได้บันทึกจะหายไปด้วย' : 'Unsaved changes to this design will also be discarded.'}
          </p>}
        </div>
        {deleteError && <p role="alert">{isThai ? 'ลบโปรเจกต์ไม่ได้' : 'Could not delete the project.'}</p>}
        <div className="design-delete-actions">
          <button type="button" ref={cancelDeleteButton} onClick={() => deleteDialog.current?.close()}>No</button>
          <button type="button" className="design-delete-yes" onClick={confirmDeleteDesign}>Yes</button>
        </div>
      </dialog>
    </dialog>
    {message && <p className="design-message" role="status">{message}</p>}
    <div className="design-layout" data-inspector-open={inspectorOpen}>
      <div id="design-workspace-viewport" ref={viewportElement} style={{ height: viewportHeight }}
        className={placing || drawing ? 'design-viewport is-placing' : 'design-viewport'}
        onPointerDownCapture={event => {
          if (event.button !== 2) return;
          suppressDrawMenuUntil.current = 0;
          rightDrawGesture.current = drawing && event.target instanceof HTMLCanvasElement
            ? { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false } : null;
        }}
        onPointerMoveCapture={event => {
          const gesture = rightDrawGesture.current;
          if (gesture?.id === event.pointerId && Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 5) {
            gesture.moved = true;
          }
        }}
        onPointerCancelCapture={() => { rightDrawGesture.current = null; }}
        onPointerUpCapture={event => {
          const gesture = rightDrawGesture.current;
          if (event.button !== 2 || gesture?.id !== event.pointerId) return;
          rightDrawGesture.current = null;
          if (!drawing) return;
          suppressDrawMenuUntil.current = Date.now() + 500;
          if (gesture.moved || Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 5) return;
          if (draft.length >= 2) finishDrawing();
          else cancelDrawing();
        }}
        onContextMenu={event => {
          if (event.target instanceof HTMLCanvasElement && (drawing || Date.now() < suppressDrawMenuUntil.current)) {
            event.preventDefault();
          }
        }}
        onDragEnter={event => {
          if (!event.dataTransfer.types.includes('Files')) return;
          event.preventDefault();
          fileDragDepth.current += 1;
          setFileOverViewport(true);
        }}
        onDragLeave={() => {
          fileDragDepth.current = Math.max(0, fileDragDepth.current - 1);
          if (fileDragDepth.current === 0) setFileOverViewport(false);
        }}
        onDrop={drop} onDragOver={event => {
          if (event.dataTransfer.types.includes('Files') || event.dataTransfer.types.includes(dragType)) {
            event.preventDefault();
            event.dataTransfer.dropEffect = importing || exporting ? 'none' : 'copy';
          }
        }}>
        <Canvas dpr={[1, 1.5]} camera={{ position: [9, 8, 11], fov: 44, far: 150 }}
          fallback={<p className="design-hint">{isThai ? 'เบราว์เซอร์นี้ไม่รองรับ WebGL' : 'This browser does not support WebGL.'}</p>}>
          <DesignScene twinFloor theme={theme} valveLanguage={isThai ? 'th' : 'en'}
            onToggleValve={id => editDesign(scene => ({
              ...scene, items: scene.items.map(item => item.id === id && item.kind === 'valve'
                ? { ...item, valveClosed: !item.valveClosed } : item),
            }))} items={canvasItems} pipes={pipes} routes={routes} drawing={drawing} draft={draft} draftFrom={draftFrom}
            previewFlow={previewFlow} onDrawPort={selectDrawPort}
            onMovePipeBend={changePipeBend} bendLabel={isThai ? 'ขยับจุดหักมุม' : 'Move pipe bend'}
            selectedRoute={selectedRouteId} onRoute={id => {
              if (connectMode) return;
              selectItem(null);
              setSelectedRouteId(id);
              setInspectorOpen(true);
            }} connectMode={connectMode} from={from} selectedPipe={selectedPipeId}
            onPort={selectPort}
            onDragSource={source => { setConnectMode(true); setFrom(source); setMessage(''); }}
            onDropPipe={(source, target) => {
              if (target === null) setFrom(null);
              else connectPorts(source, target);
            }}
            onPipe={id => {
              if (connectMode) return;
              selectItem(null);
              setSelectedPipeId(id);
              setInspectorOpen(true);
            }} selectedId={selectedId} mode={mode} view={view} viewRevision={viewRevision} grid={grid}
            cameraAction={cameraAction} cameraRef={camera} exportContentRef={exportContent} onChange={changeTransform}
            onSelect={id => { if (!connectMode) selectItem(id); }}
            onFloor={point => {
              if (importing) return;
              if (drawing) addRoutePoint(point);
              else if (placing) place(placing, point);
              else if (!connectMode) selectItem(null);
            }} />
        </Canvas>
        {mouseScale && <div className="design-mouse-scale-hint" role="status">
          {isThai ? 'ขยับเมาส์เพื่อปรับขนาด · คลิกหรือ Enter เพื่อยืนยัน · Esc เพื่อยกเลิก' :
            'Move mouse to scale · Click or Enter to confirm · Esc to cancel'}
        </div>}
        {fileOverViewport && <div className="design-glb-drop" aria-hidden="true">
          <strong>{isThai ? 'ปล่อยไฟล์ .glb ที่นี่' : 'Drop your .glb here'}</strong>
          <span>{isThai ? 'สูงสุด 100,000 kB ต่อไฟล์' : 'Up to 100,000 kB per file'}</span>
        </div>}
        <div className="design-scene-overlay" ref={sceneHeader}>
          <div className="design-scene-control-card design-canvas-tools" role="group" aria-label={isThai ? 'ควบคุมพื้นที่ออกแบบ' : 'Workspace controls'}>
            {(selectedRoute || selectedPipe) && <label className="design-pipe-size">
              <span>{isThai ? 'ขนาดท่อ' : 'Pipe size'}</span>
              <input type="range" min={0.25} max={4} step={0.05} disabled={historyLocked}
                value={(selectedRoute ?? selectedPipe)?.diameterScale ?? 1}
                aria-label={isThai ? 'เส้นผ่านศูนย์กลางท่อเทียบกับขนาดเดิม' : 'Pipe diameter relative to default'}
                onPointerDown={() => { pipeSizeGesture.current = Symbol(); }}
                onPointerUp={() => { pipeSizeGesture.current = undefined; }}
                onPointerCancel={() => { pipeSizeGesture.current = undefined; }}
                onBlur={() => { pipeSizeGesture.current = undefined; }}
                onChange={event => {
                  const diameterScale = event.currentTarget.valueAsNumber;
                  editDesign(scene => selectedRoute ? {
                    ...scene, routes: scene.routes.map(route => route.id === selectedRoute.id ? { ...route, diameterScale } : route),
                  } : {
                    ...scene, pipes: scene.pipes.map(pipe => pipeKey(pipe.from, pipe.fromPort) === selectedPipeId
                      ? { ...pipe, diameterScale } : pipe),
                  }, pipeSizeGesture.current);
                }} />
              <output>{Number(((selectedRoute ?? selectedPipe)?.diameterScale ?? 1).toFixed(2))}×</output>
            </label>}
            <div className="design-history-tools" role="group" aria-label={isThai ? 'ประวัติการแก้ไข' : 'Edit history'}>
              <button type="button" disabled={historyLocked || history.past.length === 0}
                aria-label={isThai ? 'ย้อนกลับ' : 'Undo'} title={isThai ? 'ย้อนกลับ (Ctrl+Z)' : 'Undo (Ctrl+Z)'}
                onClick={() => stepHistory('undo')}><DesignIcon path={icons.undo} /></button>
              <button type="button" disabled={historyLocked || history.future.length === 0}
                aria-label={isThai ? 'ทำซ้ำ' : 'Redo'} title={isThai ? 'ทำซ้ำ' : 'Redo'}
                onClick={() => stepHistory('redo')}><DesignIcon path={icons.redo} /></button>
            </div>
            <div className="design-scene-toggle-group">
              <button type="button" aria-pressed={grid} onClick={() => setGrid(value => !value)}>
                <DesignIcon path={icons.grid} />{isThai ? 'ตาราง' : 'Grid'}
              </button>
              <button type="button" aria-pressed={snap} onClick={() => setSnap(value => !value)}
                title={isThai ? 'จัดแนวอุปกรณ์ใหม่ตามกริด 1 เมตร' : 'Snap new equipment to the 1 m grid'}>
                <DesignIcon path={icons.snap} />Snap
              </button>
              <button type="button" disabled={!items.length} aria-pressed={allModelsLocked}
                onClick={() => setModelLocks(!allModelsLocked)}>
                <DesignIcon path={allModelsLocked ? icons.unlock : icons.lock} />{lockAllLabel}
              </button>
              <button type="button" onClick={resetView} title={isThai ? 'คืนมุมมอง' : 'Reset view'}>
                <DesignIcon path={icons.reset} />{isThai ? 'คืนมุมมอง' : 'Reset'}
              </button>
            </div>
            <div className="design-tool-group" role="group" aria-label={isThai ? 'เครื่องมือจัดวาง' : 'Transform tools'}>
              {tools.map(tool => <button key={tool.id} type="button" aria-pressed={mode === tool.id}
                disabled={!selected || selected.locked || connectMode || drawing} title={tool.id === 'scale' ? tool[language] + ' (S)' : tool[language]} aria-label={tool[language]}
                onClick={() => setMode(tool.id)}><DesignIcon path={tool.icon} /></button>)}
            </div>
            <div className="design-tool-group" role="group" aria-label={isThai ? 'กล้อง' : 'Camera'}>
              {([
                ['fit', 'แสดงแบบทั้งหมด', 'Fit design', icons.fit],
                ['in', 'ซูมเข้า', 'Zoom in', icons.zoomIn],
                ['out', 'ซูมออก', 'Zoom out', icons.zoomOut],
              ] as const).map(([kind, th, en, path]) => <button key={kind} type="button"
                disabled={kind === 'fit' && items.length + routes.length === 0}
                title={isThai ? th : en} aria-label={isThai ? th : en}
                onClick={() => setCameraAction({ kind })}><DesignIcon path={path} /></button>)}
              <button type="button" title={isThai ? 'มุมมองฉาก' : 'Scene view'}
                aria-label={isThai ? 'มุมมองฉาก' : 'Scene view'}
                {...{ popovertarget: 'design-scene-views' }}
                onClick={event => {
                  const trigger = event.currentTarget.getBoundingClientRect();
                  const menu = viewMenu.current;
                  if (!menu) return;
                  menu.style.top = trigger.bottom + 6 + 'px';
                  menu.style.right = Math.max(8, document.documentElement.clientWidth - trigger.right) + 'px';
                }}>
                <DesignIcon path={icons.cube} />
              </button>
            </div>
            <button type="button" aria-pressed={inspectorOpen} onClick={() => setInspectorOpen(value => !value)}
              title={isThai ? 'แผงวัตถุ' : 'Object Inspector'} aria-label={isThai ? 'แผงวัตถุ' : 'Object Inspector'}>
              <DesignIcon path={icons.panel} />
            </button>
          </div>
          <div className="design-scene-title-card">
            <div className="design-project-identity">
              {renameDraft !== null ? <form className="design-project-rename" onSubmit={event => {
                event.preventDefault();
                const nextName = renameDraft.trim();
                if (!nextName) return;
                setName(nextName);
                setRenameDraft(null);
                setNameError('');
              }} onKeyDown={event => {
                if (event.key === 'Escape') {
                  event.preventDefault();
                  setRenameDraft(null);
                  setNameError('');
                }
              }}>
                <input ref={nameInput} type="text" autoFocus required maxLength={maxDesignNameLength}
                  aria-label={renameLabel} aria-invalid={Boolean(nameError)}
                  aria-describedby={nameError ? 'design-name-error' : undefined} value={renameDraft}
                  onFocus={event => event.currentTarget.select()}
                  onChange={event => {
                    setRenameDraft(event.currentTarget.value);
                    setNameError('');
                  }} />
                <button type="submit" disabled={!renameDraft.trim()}
                  aria-label={isThai ? 'ยืนยันชื่อ' : 'Apply name'} title={isThai ? 'ยืนยันชื่อ' : 'Apply name'}>
                  <DesignIcon path={icons.check} />
                </button>
                <button type="button" onClick={() => {
                  setRenameDraft(null);
                  setNameError('');
                }}
                  aria-label={isThai ? 'ยกเลิก' : 'Cancel'} title={isThai ? 'ยกเลิก' : 'Cancel'}>
                  <DesignIcon path={icons.close} />
                </button>
              </form> : <div className="design-project-title">
                <div className="design-project-name">
                  <h1 title={projectTitle}>{projectTitle}</h1>
                  <button type="button" aria-label={renameLabel} title={renameLabel}
                    onClick={() => setRenameDraft(name)}><DesignIcon path={icons.draw} /></button>
                </div>
                <span className="design-scene-view-badge">
                  {view === 'perspective' ? (isThai ? 'มุมมอง 3D' : '3D View') : views.find(option => option.id === view)?.[language]}
                </span>
              </div>}
              {nameError && <p className="design-rename-error" id="design-name-error" role="alert">{nameError}</p>}
              <div className="design-scene-meta">
                <span role="status">{projectStatus}</span><span aria-hidden="true"> · </span>
                <strong>{isThai ? `วางแล้ว ${items.length} ชิ้น` : `${items.length} items placed`}</strong>
              </div>
            </div>
          </div>
        </div>
        <div className="design-hint" aria-live="polite">
          {drawing ? (draftFrom
              ? (isThai ? 'คลิกกริดเพื่อวางจุด แล้วคลิก IN · คลิกขวาเพื่อจบแบบปลายเปิด' : 'Add grid points, then click IN. Right-click to leave the end open.')
              : draft.length
                ? (isThai ? 'คลิกกริดเพื่อวางจุด · คลิกขวาเพื่อจบแนวท่อ' : 'Add grid points. Right-click to finish.')
                : (isThai ? 'คลิก OUT เพื่อเริ่มจากเครื่อง หรือคลิกกริดเพื่อวาดบนพื้น' : 'Start at OUT, or click the grid to draw a floor pipe.'))
            : connectMode ? (from === null
            ? (isThai ? 'ลากจากรู IN หรือ OUT ไปยังรูอีกชนิดบนอุปกรณ์ปลายทาง' : 'Drag from an IN or OUT port to its counterpart on another device.')
            : (isThai ? 'ปล่อยหรือคลิกที่รูอีกชนิด' : 'Drop or click on the opposite port type.') + ' · ' + labelItem(from.id) + ' · ' + from.port.toUpperCase())
            : placing
            ? (isThai ? 'คลิกพื้นที่ 3D เพื่อวาง ' : 'Click the floor to place ') + (placing === 'custom' ? pendingModel?.asset.name ?? catalog.custom[language] : catalog[placing][language])
            : isThai ? 'ลากซ้ายเพื่อหมุน · ลากขวาเพื่อเลื่อน · เลื่อนล้อเพื่อซูม' : 'Left drag to orbit · Right drag to pan · Scroll to zoom'}
          {drawing && <>
            <button type="button" disabled={draft.length < 2} onClick={() => finishDrawing()}>{isThai ? 'จบแนวท่อ' : 'Finish Pipe'}</button>
            <button type="button" onClick={cancelDrawing}>{isThai ? 'ยกเลิก' : 'Cancel'}</button>
          </>}
          {placing && <button type="button" onClick={() => { setPlacing(null); setPendingModel(null); }}>{isThai ? 'ยกเลิก' : 'Cancel'}</button>}
        </div>
      </div>

      <button className="design-viewport-resize" type="button" aria-controls="design-workspace-viewport"
        aria-label={isThai ? 'ปรับความสูงฉาก 3D ด้วยการลากหรือกดลูกศรขึ้นลง' : 'Resize 3D view by dragging or pressing Up or Down'}
        title={isThai ? 'ลากขึ้นลงเพื่อปรับความสูง · ดับเบิลคลิกเพื่อคืนค่า' : 'Drag to resize · Double-click to reset'}
        onPointerDown={event => {
          if (event.button !== 0 || !event.isPrimary || !viewportElement.current) return;
          resizeGesture.current = { pointerId: event.pointerId, y: event.clientY,
            height: viewportElement.current.getBoundingClientRect().height };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event => {
          const start = resizeGesture.current;
          if (start?.pointerId === event.pointerId) resizeViewport(start.height + event.clientY - start.y);
        }}
        onLostPointerCapture={() => { resizeGesture.current = null; }}
        onDoubleClick={() => setViewportHeight(undefined)}
        onKeyDown={event => {
          if (!viewportElement.current) return;
          if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault();
            resizeViewport(viewportElement.current.getBoundingClientRect().height + (event.key === 'ArrowUp' ? -24 : 24));
          } else if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setViewportHeight(undefined);
          }
        }}>
        <span aria-hidden="true" />
      </button>
      {inspectorOpen && <aside className="design-properties" aria-labelledby="design-properties-title">
        <div className="design-inspector-heading">
          <h2 id="design-properties-title">{isThai ? 'แผงวัตถุ' : 'Object Inspector'}</h2>
          <button type="button" aria-label={isThai ? 'ปิดแผงวัตถุ' : 'Close inspector'}
            title={isThai ? 'ปิดแผงวัตถุ' : 'Close inspector'} onClick={() => setInspectorOpen(false)}>
            <DesignIcon path={icons.close} />
          </button>
        </div>
        {selectedRoute ? <section className="design-inspector">
          <div className="design-selection">
            <h3>{isThai ? 'ท่อบนพื้น' : 'Floor pipe'}</h3>
            <button type="button" className="design-remove" aria-label={isThai ? 'ลบแนวท่อ' : 'Delete pipe route'}
              title={isThai ? 'ลบแนวท่อ' : 'Delete pipe route'} onClick={() => {
                editDesign(scene => ({ ...scene, routes: scene.routes.filter(route => route.id !== selectedRoute.id) }));
                setSelectedRouteId(null);
              }}>×</button>
          </div>
          <PipeColorPicker language={language} color={selectedRoute.color} onChange={color => {
            editDesign(scene => ({
              ...scene,
              routes: scene.routes.map(value => value.id === selectedRoute.id ? { ...value, color } : value),
            }));
          }} />
          <p className="design-bend-hint">{isThai ? 'คลิกค้างแล้วลากตรงช่วงท่อหรือจุด ◆ เพื่อปรับแนว' : 'Drag the pipe itself or a ◆ handle to reroute it.'}</p>
          <p className="design-pipe-path">
            <strong>{selectedRoute.from && selectedRoute.to
              ? (isThai ? 'ต่อครบ' : 'Connected')
              : (isThai ? 'มีปลายท่อเปิด' : 'Open end')}</strong><br />
            {(selectedRoute.fromPort ?? 'out').toUpperCase()} · {selectedRoute.from ? labelItem(selectedRoute.from) : '—'}<br />
            {(selectedRoute.toPort ?? 'in').toUpperCase()} · {selectedRoute.to ? labelItem(selectedRoute.to) : '—'}
          </p>
        </section> : selectedPipe ? <section className="design-inspector">
          <div className="design-selection">
            <h3>{isThai ? 'ท่อเชื่อม' : 'Pipe connection'}</h3>
            <button type="button" className="design-remove"
              aria-label={isThai ? 'ลบท่อ' : 'Delete pipe'}
              title={isThai ? 'ลบท่อ' : 'Delete pipe'} onClick={() => {
                editDesign(scene => ({ ...scene, pipes: scene.pipes.filter(pipe => pipeKey(pipe.from, pipe.fromPort) !== selectedPipeId) }));
                setSelectedPipeId(null);
              }}>×</button>
          </div>
          <PipeColorPicker language={language} color={selectedPipe.color} onChange={color => {
            editDesign(scene => ({
              ...scene,
              pipes: scene.pipes.map(value => pipeKey(value.from, value.fromPort) === selectedPipeId ? { ...value, color } : value),
            }));
          }} />
          <p className="design-bend-hint">{isThai ? 'คลิกค้างแล้วลากช่วงท่อเพื่อสร้างมุมบนพื้น' : 'Drag any section of pipe to set a floor bend.'}</p>
          <p className="design-pipe-path">{(selectedPipe.fromPort ?? 'out').toUpperCase()} · {labelItem(selectedPipe.from)}<br />
            {(selectedPipe.toPort ?? 'in').toUpperCase()} · {labelItem(selectedPipe.to)}</p>
        </section> : selected ? <section className="design-inspector">
          <div className="design-selection">
            {selected.kind !== 'custom' && <img src={equipmentImages[selected.kind]} alt="" />}
            <ModelNameEditor key={selected.id} name={labelItem(selected.id)}
              label={isThai ? 'แก้ชื่อโมเดล' : 'Rename model'}
              onRename={name => editDesign(scene => ({
                ...scene,
                items: scene.items.map(item => item.id === selected.id ? { ...item, displayName: name || undefined } : item),
              }))} />
            <button type="button" className="design-model-lock" aria-pressed={Boolean(selected.locked)}
              title={modelLockLabel} aria-label={modelLockLabel} onClick={() => setModelLocks(!selected.locked, selected.id)}>
              <DesignIcon path={selected.locked ? icons.unlock : icons.lock} />
            </button>
            <button type="button" className="design-remove" disabled={selected.locked}
              aria-label={isThai ? 'ลบวัตถุที่เลือก' : 'Remove selected object'}
              title={isThai ? 'ลบวัตถุที่เลือก' : 'Remove selected object'} onClick={() => {
                editDesign(scene => scene.items.some(item => item.id === selected.id && item.locked) ? scene : ({
                  items: scene.items.filter(item => item.id !== selected.id),
                  pipes: scene.pipes.filter(pipe => pipe.from !== selected.id && pipe.to !== selected.id),
                  routes: scene.routes.flatMap(route => {
                    if (route.from !== selected.id && route.to !== selected.id) return [route];
                    if (route.points.length < 2) return [];
                    return [{ ...route, from: route.from === selected.id ? undefined : route.from,
                      fromPort: route.from === selected.id ? undefined : route.fromPort,
                      to: route.to === selected.id ? undefined : route.to,
                      toPort: route.to === selected.id ? undefined : route.toPort }];
                  }),
                }));
                selectItem(null);
              }}>
              <span aria-hidden="true">×</span>
            </button>
          </div>
          {selected.locked && <p className="design-lock-note" role="status">{isThai
            ? 'ล็อกอยู่ · ปลดล็อกก่อนย้าย หมุน ปรับขนาด หรือลบ'
            : 'Locked · Unlock to move, rotate, resize, or remove.'}</p>}
          <div className="design-inspector-tabs" role="group" aria-label={isThai ? 'รายละเอียดอุปกรณ์' : 'Object details'}>
            <button type="button" aria-pressed={inspectorTab === 'properties'} onClick={() => setInspectorTab('properties')}>
              {isThai ? 'คุณสมบัติ' : 'Properties'}
            </button>
            <button type="button" aria-pressed={inspectorTab === 'ports'} onClick={() => setInspectorTab('ports')}>
              {isThai ? 'พอร์ต' : 'Ports'}
            </button>
          </div>
          {inspectorTab === 'ports' && <div className="design-imported-properties">
            {selected.kind === 'custom' && <label className="design-imported-role">
              {isThai ? 'ชนิดอุปกรณ์ GLB' : 'GLB equipment type'}
              <select value={selected.importedRole ?? ''} onChange={event => {
                const role = event.target.value;
                if (!role && !selectedHasPipes) changeItem({ ...selected, importedRole: undefined, portOffsets: selected.portOffsets });
                if (isImportedRole(role)) changeItem({ ...selected, importedRole: role });
              }}>
                <option value="" disabled={selectedHasPipes}>{isThai ? 'ยังไม่กำหนด' : 'Unassigned'}</option>
                {importedRoles.map(role => <option key={role} value={role}>{catalog[role][language]}</option>)}
              </select>
            </label>}
            {availablePorts(selected).length > 0 && <p>{isThai
              ? 'พอร์ตใช้พิกัด X/Y/Z เทียบกับจุดวางของโมเดล'
              : 'Port X/Y/Z coordinates are relative to the model placement origin.'}</p>}
            {availablePorts(selected).length === 0 && <p>
              {isThai ? 'อุปกรณ์นี้ยังไม่มีพอร์ต IN/OUT' : 'This item has no IN/OUT ports.'}
            </p>}
            {availablePorts(selected).map(port => {
              const coordinates = portPosition(selected, port);
              if (!coordinates) return null;
              return <fieldset key={port}>
                <legend>{port.toUpperCase()} · {isThai ? 'ตำแหน่งพอร์ต' : 'Port position'}</legend>
                {(['X', 'Y', 'Z'] as const).map((axis, index) => (
                  <label key={axis}>{axis}<input key={selected.id + ':' + coordinates[index]} type="number" step="any"
                    aria-label={port.toUpperCase() + ' ' + axis} defaultValue={coordinates[index]} readOnly={selected.kind !== 'custom'}
                    onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }}
                    onBlur={event => {
                      if (selected.kind !== 'custom') return;
                      const input = event.currentTarget;
                      const value = input.valueAsNumber;
                      if (!Number.isFinite(value)) {
                        input.value = String(coordinates[index]);
                        return;
                      }
                      if (value === coordinates[index]) return;
                      const next = [...coordinates] as Triple;
                      next[index] = value;
                      changeItem({ ...selected, portOffsets: { ...selected.portOffsets, [port]: next } });
                    }} /></label>
                ))}
              </fieldset>;
            })}
          </div>}
          {inspectorTab === 'properties' && <fieldset className="design-model-color">
            <legend>{isThai ? 'สีโมเดล' : 'Model color'}</legend>
            <input type="color" aria-label={isThai ? 'เลือกสีโมเดล' : 'Choose model color'}
              value={selected.color ?? catalog[selected.kind].color}
              onClick={() => { colorGesture.current = Symbol(); }}
              onChange={event => {
                const color = event.target.value;
                editDesign(scene => ({ ...scene, items: scene.items.map(item => item.id === selected.id ? { ...item, color } : item) }), colorGesture.current);
              }} />
            <output>{selected.color?.toUpperCase() ?? (isThai ? 'สีเดิม' : 'Original')}</output>
            <button type="button" disabled={!selected.color}
              onClick={() => changeItem({ ...selected, color: undefined })}>{isThai ? 'คืนสีเดิม' : 'Reset color'}</button>
          </fieldset>}
          {inspectorTab === 'properties' && <fieldset className="design-tank-transparency">
            <legend>{transparencyLabel}</legend>
            <span>{isThai ? 'ทึบ' : 'Opaque'}</span>
            <input id="design-tank-transparency" type="range" min={0} max={100} step={1}
              aria-label={transparencyLabel}
              aria-valuetext={`${transparency}%`}
              value={transparency}
              onPointerDown={() => { transparencyGesture.current = Symbol(); }}
              onPointerUp={() => { transparencyGesture.current = undefined; }}
              onPointerCancel={() => { transparencyGesture.current = undefined; }}
              onKeyDown={() => { transparencyGesture.current = undefined; }}
              onBlur={() => { transparencyGesture.current = undefined; }}
              onChange={event => {
                const shellTransparency = event.target.valueAsNumber;
                editDesign(scene => ({
                  ...scene,
                  items: scene.items.map(item => item.id === selected.id ? { ...item, shellTransparency } : item),
                }), transparencyGesture.current);
              }} />
            <span>{isThai ? 'ใส' : 'Clear'}</span>
            <output htmlFor="design-tank-transparency">{transparency}%</output>
          </fieldset>}
          {inspectorTab === 'properties' && fields.map(field => <fieldset key={field.id}>
            <legend>{field[language]}</legend>
            {(['X', 'Y', 'Z'] as const).map((axis, index) => {
              const current = Number(selected[field.id][index].toFixed(3));
              return <label key={axis}>{axis}<input key={selected.id + ':' + current} type="number" step="any"
                min={field.id === 'scale' ? 0.01 : undefined}
                aria-label={field[language] + ' ' + axis} defaultValue={current} readOnly={selected.locked}
                onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }}
                onBlur={event => {
                  const input = event.currentTarget;
                  if (selected.locked || !input.validity.valid || !Number.isFinite(input.valueAsNumber)) {
                    input.value = String(current);
                    return;
                  }
                  if (input.valueAsNumber === current) return;
                  const values = [...selected[field.id]] as Triple;
                  values[index] = input.valueAsNumber;
                  changeTransform(selected.id, field.id, values);
                }} /></label>;
            })}
          </fieldset>)}
        </section> : <p className="design-empty">{isThai
          ? 'เลือกวัตถุในฉากเพื่อปรับค่า'
          : 'Select an object in the scene to edit its properties.'}</p>}
      </aside>}
      <section className="design-library" aria-labelledby="design-equipment-title">
        <div className="design-library-heading">
          <h2 id="design-equipment-title">{isThai ? 'คลังอุปกรณ์' : 'Equipment library'}</h2>
          <div className="design-shelf-actions">
            {libraryOpen && <>
              <label className="design-shelf-search">
                <DesignIcon path={icons.search} />
                <input type="search" aria-label={isThai ? 'ค้นหาอุปกรณ์' : 'Search equipment'}
                  placeholder={isThai ? 'ค้นหาอุปกรณ์...' : 'Filter equipment...'} value={equipmentQuery}
                  onChange={event => setEquipmentQuery(event.currentTarget.value)} />
              </label>
            </>}
            <button type="button" aria-expanded={libraryOpen} aria-controls="design-equipment-body" onClick={() => {
              if (libraryOpen) setPlacing(null);
              setLibraryOpen(open => !open);
            }}>
              {libraryOpen ? (isThai ? 'ซ่อน' : 'Hide') : (isThai ? 'แสดง' : 'Show')} <DesignIcon path={icons.chevron} />
            </button>
          </div>
        </div>
        <div id="design-equipment-body" className="design-dock-body" hidden={!libraryOpen}>
          <div className="design-library-sidebar">
            <nav id="design-equipment-categories" aria-label={isThai ? 'หมวดอุปกรณ์' : 'Equipment categories'}>
              {(Object.keys(categories) as Category[]).map(id => (
                <div className="design-library-system" key={id}>
                  <button type="button" aria-expanded={openCategory === id}
                    aria-controls={'design-equipment-groups-' + id} onClick={() => {
                      setOpenCategory(open => open === id ? null : id);
                      if (category !== id) {
                        setCategory(id);
                        chooseEquipmentGroup(null);
                      }
                    }}>
                    <DesignIcon path={id === 'edi' ? icons.tank : icons.compressor} />
                    <span>{categories[id].label}</span>
                    <span className="design-library-chevron" aria-hidden="true"><DesignIcon path={icons.chevron} /></span>
                  </button>
                  <div id={'design-equipment-groups-' + id} className="design-library-subgroups" hidden={openCategory !== id}>
                    {category === id && <>
                      <button type="button" aria-pressed={equipmentGroup === null} onClick={() => chooseEquipmentGroup(null)}>
                        <span>{isThai ? 'อุปกรณ์ทั้งหมด' : 'All equipment'}</span>
                        <span className="design-category-count">{matchingEquipment.length}</span>
                      </button>
                      {equipmentGroups.filter(group => systemEquipment.some(group.matches)).map(group => (
                        <button key={group.id} type="button" aria-pressed={equipmentGroup === group.id}
                          onClick={() => chooseEquipmentGroup(group.id)}>
                          <span>{group[language]}</span>
                          <span className="design-category-count">{matchingEquipment.filter(group.matches).length}</span>
                        </button>
                      ))}
                    </>}
                  </div>
                </div>
              ))}
            </nav>
            <div className="design-pipe-tool-panel">
              <h3>{isThai ? 'เครื่องมือท่อ' : 'Piping tools'}</h3>
              <div className="design-pipe-tools" role="group" aria-label={isThai ? 'เครื่องมือท่อ' : 'Piping tools'}>
                <button type="button" aria-pressed={drawing} aria-keyshortcuts="P" onClick={toggleDrawPipe}>
                  <span className="design-pipe-tool-icon"><DesignIcon path={icons.draw} /></span>
                  <span>{isThai ? 'วาดท่อ' : 'Draw Pipe'}</span>
                </button>
                <button type="button" aria-pressed={connectMode} aria-keyshortcuts="C" onClick={toggleConnectPipe}>
                  <span className="design-pipe-tool-icon"><DesignIcon path={icons.connect} /></span>
                  <span>{isThai ? 'เชื่อมท่อ' : 'Connect Pipe'}</span>
                </button>
              </div>
            </div>
          </div>
          <div id="design-equipment-tray">
            <div className="design-shelf-caption">
              <span>{isThai ? 'คลิกหรือลากเพื่อวางอุปกรณ์' : '3D equipment assets • Click or drag to place'}</span>
              <span>{isThai ? `แสดง ${visibleEquipment.length} จาก ${systemEquipment.length} รายการ` : `Showing ${visibleEquipment.length} of ${systemEquipment.length} items`}</span>
            </div>
            {visibleEquipment.length === 0 && <p className="design-shelf-empty">{isThai ? 'ไม่พบอุปกรณ์ในหมวดนี้' : 'No equipment found in this category'}</p>}
            <div className="design-catalog" data-category={category} role="group" aria-label={categories[category].label}>
              {visibleEquipment.map(kind => (
                <button type="button" key={kind} data-kind={kind} title={catalog[kind][language]} draggable aria-pressed={kind === 'pipe' ? drawing : placing === kind}
                  onClick={() => {
                    if (kind === 'pipe') {
                      if (drawing) cancelDrawing();
                      else startDrawing();
                      return;
                    }
                    if (!finishDraftFirst()) return;
                    cancelDrawing();
                    setConnectMode(false);
                    setFrom(null);
                    setPlacing(current => current === kind ? null : kind);
                  }}
                  onDragStart={event => {
                    if (!finishDraftFirst()) {
                      event.preventDefault();
                      return;
                    }
                    cancelDrawing();
                    setConnectMode(false);
                    setFrom(null);
                    event.dataTransfer.setData(dragType, kind);
                    event.dataTransfer.effectAllowed = 'copy';
                  }}>
                  <span className="design-equipment-photo">
                    {isWaterTankKind(kind) ? <span className="design-equipment-tag">{catalog[kind].capacity}Q</span>
                      : equipmentTags[kind] && <span className="design-equipment-tag">{equipmentTags[kind][isThai ? 0 : 1]}</span>}
                    <img src={equipmentImages[kind]} alt="" draggable={false} />
                  </span>
                  <span className="design-equipment-name">{catalog[kind][language]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  </section>;
}
