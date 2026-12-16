import { Suspense, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Grid, Html, OrbitControls, useGLTF } from '@react-three/drei';
import { Box3, PerspectiveCamera, Vector3 } from 'three';
import type { OrbitControls as OrbitController } from 'three-stdlib';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { numericTelemetryField } from '../../shared/telemetryPayload';
import type { MqttStatus, TelemetryRow } from '../../shared/types';
import { ediDevice, ediStatus, EdiReadouts, getEdiAnchors, getEdiNode, useEdiTelemetry, type EdiLabelFilter, type EdiNode } from './EdiTelemetry';
import { EdiPipeFlow, useEdiFreshReading } from './EdiPipeFlow';
import { EdiCameraPresets, EdiEquipmentDetails, EdiZoneControls, ediViews, type EdiView } from './EdiZoneUi';
import type { Theme } from '../../shared/ThemeToggle';
import type { Language } from '../../shared/i18n';
import './digital-twin.css';

const models = {
  factory: '/models/factory.glb',
  EDI: '/models/EDI WATER SYSTEM.glb',
  stack: '/models/EDIStack.glb',
  tank: '/models/EDITank5Q.glb',
} as const;

export type TwinView = keyof typeof models;

const frontView = new Vector3(-0.025, 1.15, 1).normalize();
const zoneView = new Vector3(-1, 0.32, 0.02).normalize();
const equipmentView = new Vector3(0.65, 0.48, 1).normalize();
const openingFill = 0.92;

function FitOpeningCamera({ bounds, view, controls, focusRequest }: {
  bounds: Box3;
  view: TwinView;
  controls: RefObject<OrbitController>;
  focusRequest: number;
}) {
  const { camera, size: { width, height }, invalidate } = useThree();

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !controls.current || width <= 0 || height <= 0 || bounds.isEmpty()) return;
    const target = bounds.getCenter(new Vector3());
    const direction = view === 'factory' ? frontView : view === 'EDI' ? zoneView : equipmentView;
    const right = new Vector3(0, 1, 0).cross(direction).normalize();
    const up = direction.clone().cross(right);
    const vertical = Math.tan(camera.fov * Math.PI / 360) * openingFill;
    const horizontal = vertical * width / height;
    const corner = new Vector3();
    let distance = view === 'EDI' ? 0.69 : 2;
    // Fit the projected corners in both axes, accounting for each corner's depth.
    for (const x of [bounds.min.x, bounds.max.x]) {
      for (const y of [bounds.min.y, bounds.max.y]) {
        for (const z of [bounds.min.z, bounds.max.z]) {
          corner.set(x, y, z).sub(target);
          const depth = corner.dot(direction);
          distance = Math.max(distance, depth + Math.abs(corner.dot(right)) / horizontal,
            depth + Math.abs(corner.dot(up)) / vertical);
        }
      }
    }

    const orbit = controls.current;
    orbit.maxDistance = Math.max(25, distance * 1.2);
    orbit.target.copy(target);
    camera.position.copy(target).addScaledVector(direction, distance);
    orbit.update();
    invalidate();
  }, [bounds, camera, controls, focusRequest, height, invalidate, view, width]);

  return null;
}

function TwinModel({ view, onOpenDetail, language, embedded, controls, payload, activeFlow, filter, selected, onSelect, fresh, cameraView }: {
  view: TwinView;
  onOpenDetail: () => void;
  language: Language;
  embedded: boolean;
  controls: RefObject<OrbitController>;
  payload?: TelemetryRow['payload'];
  activeFlow: number | null;
  filter: EdiLabelFilter;
  selected: EdiNode | null;
  onSelect: (node: EdiNode) => void;
  fresh: boolean;
  cameraView: { preset: EdiView; request: number };
}) {
  const { scene } = useGLTF(models[view]);
  const { model, scale, position, bounds, hotspot, anchors } = useMemo(() => {
    const model = clone(scene);
    const originalBounds = new Box3().setFromObject(model);
    const size = originalBounds.getSize(new Vector3());
    const center = originalBounds.getCenter(new Vector3());
    const scale = 4 / (Math.max(size.x, size.y, size.z) || 1);
    const position = new Vector3(-center.x * scale, -originalBounds.min.y * scale, -center.z * scale);
    const bounds = originalBounds.clone();
    bounds.min.multiplyScalar(scale).add(position);
    bounds.max.multiplyScalar(scale).add(position);
    const ediTank = view === 'factory' ? model.getObjectByName('EDI_TANK') : undefined;
    let hotspot = new Vector3(0.8, size.y * scale + 0.28, -0.7);
    if (ediTank) {
      hotspot = ediTank.getWorldPosition(new Vector3());
      hotspot.multiplyScalar(scale).add(position);
      hotspot.x -= 0.22;
      hotspot.y += 0.24;
    }
    const anchors = view === 'EDI' ? getEdiAnchors(model, scale, position) : [];
    return { model, scale, position, bounds, hotspot, anchors };
  }, [scene, view]);

  const cameraBounds = useMemo(() => {
    if (view !== 'EDI' || cameraView.preset === 'overview') return bounds;
    const focus = new Box3();
    const nodes: readonly EdiNode[] = ediViews[cameraView.preset].nodes;
    anchors.forEach(anchor => { if (nodes.includes(anchor.name)) focus.union(anchor.bounds); });
    return focus.isEmpty() ? bounds : focus.expandByScalar(0.12);
  }, [anchors, bounds, cameraView.preset, view]);

  return <>
    <primitive object={model} scale={scale} position={position} onClick={view === 'EDI' ? (event: import('@react-three/fiber').ThreeEvent<MouseEvent>) => {
      if (event.delta > 4) return;
      let object: typeof event.object | null = event.object;
      while (object && object !== model) {
        const node = getEdiNode(object);
        if (node) {
          event.stopPropagation();
          onSelect(node);
          return;
        }
        object = object.parent;
      }
    } : undefined} />
    {!embedded && <FitOpeningCamera bounds={cameraBounds} view={view} controls={controls} focusRequest={cameraView.request} />}
    {view === 'EDI' && activeFlow !== null && <EdiPipeFlow flow={activeFlow} scale={scale} offset={position} />}
    {view === 'EDI' && <EdiReadouts anchors={anchors} payload={payload} filter={filter} selected={selected} onSelect={onSelect} fresh={fresh} />}
    {view === 'factory' && <Html position={hotspot} center zIndexRange={[40, 0]}>
      <button type="button" className="twin-edi-hotspot"
        aria-label={language === 'th' ? 'เปิดโมเดล EDI Zone' : 'Open EDI Zone'}
        onPointerDown={event => event.stopPropagation()} onClick={event => {
          event.stopPropagation();
          onOpenDetail();
        }}>
        <span className="twin-edi-hotspot-dot" aria-hidden="true" />
        <span>EDI Water System Zone</span>
      </button>
    </Html>}
  </>;
}

export function DigitalTwin({ language, initialView, embedded = false, mqttStatus, theme = 'dark' }: {
  language: Language;
  initialView?: TwinView;
  embedded?: boolean;
  mqttStatus?: MqttStatus;
  theme?: Theme;
}) {
  const homeView = embedded ? 'stack' : 'factory';
  const [view, setView] = useState<TwinView>(initialView ?? homeView);
  const controls = useRef<OrbitController>(null);
  const [filter, setFilter] = useState<EdiLabelFilter>('all');
  const [selected, setSelected] = useState<EdiNode | null>(null);
  const [cameraView, setCameraView] = useState<{ preset: EdiView; request: number }>({ preset: 'overview', request: 0 });
  const opener = useRef<HTMLElement | null>(null);
  const openEquipment = (node: EdiNode) => {
    if (!selected && document.activeElement instanceof HTMLElement) opener.current = document.activeElement;
    setSelected(node);
  };
  const closeEquipment = () => {
    setSelected(null);
    opener.current?.focus();
  };
  const { row, failed } = useEdiTelemetry(view === 'EDI' && !embedded);
  const fresh = useEdiFreshReading(row?.recorded_at);
  const flow = numericTelemetryField(row?.payload, ['flow_rate', 'flow']);
  const canAnimate = fresh && !failed && mqttStatus === 'connected';
  const activeFlow = canAnimate && flow !== null && flow > 0 ? flow : null;
  const thai = language === 'th';
  const flowLabel = !canAnimate ? (thai ? 'รอข้อมูลใหม่' : 'Waiting for fresh data')
    : flow === null || flow < 0 ? (thai ? 'ไม่มีค่าอัตราการไหล' : 'No flow reading')
    : flow === 0 ? (thai ? 'ไม่มีน้ำไหล' : 'No flow')
    : (thai ? 'น้ำไหล' : 'Flowing');
  const titles = { factory: thai ? 'ผังโรงงาน' : 'Factory Overview', EDI: 'EDI Water System Zone', stack: 'EDI Stack', tank: 'EDI Tank 5Q' };
  const returnView = embedded ? 'stack' : 'factory';
  const zone = view === 'EDI';
  const { active, warnings } = ediStatus(row?.payload);
  let telemetryStatus: ReactNode;
  if (row) {
    telemetryStatus = <>
      <span className="twin-edi-reading-count"><i aria-hidden="true" />{thai ? 'มีข้อมูล' : 'Readings'} ({active})</span>
      {warnings > 0 && <span className="twin-edi-status-warning"><i aria-hidden="true" />{thai ? 'เฝ้าระวัง' : 'Warnings'} ({warnings})</span>}
      <span className="twin-edi-flow-status" data-flowing={activeFlow !== null}>{flowLabel}
        {canAnimate && flow !== null && flow >= 0 && ` · ${flow.toLocaleString(thai ? 'th-TH' : 'en-GB', { maximumFractionDigits: 3 })} m³/h`}
      </span>
      <span className="twin-edi-time">{row.device_id} · <time dateTime={row.recorded_at}>
        {new Date(row.recorded_at).toLocaleTimeString(thai ? 'th-TH' : 'en-GB')}
      </time></span>
    </>;
  } else {
    telemetryStatus = row === null
      ? (thai ? `ยังไม่มีข้อมูล ${ediDevice}` : `No readings from ${ediDevice} yet`)
      : (thai ? 'กำลังโหลดข้อมูล MQTT…' : 'Loading MQTT readings…');
  }
  const navigation = <div className="twin-edi-toolbar">
    <strong aria-live="polite">{titles[view]}</strong>
    {view !== returnView && <button type="button" onClick={() => { setSelected(null); setView(returnView); }}>
      {thai ? 'กลับไปที่ ' : 'Back to '}{titles[returnView]}
    </button>}
  </div>;

  return <section className={`twin twin-edi${zone ? ' twin-edi-zone' : ''}`} aria-label={thai ? 'โมเดล 3D ของโรงงานและระบบ EDI' : 'Factory and EDI 3D models'}>
    {zone ? <>
      <div className="twin-edi-zone-top">
        {navigation}
        <EdiZoneControls language={language} filter={filter} onFilter={setFilter} warnings={warnings} live={canAnimate} />
      </div>
      <div className="twin-edi-zone-bottom">
        <div className="twin-edi-telemetry-status twin-edi-surface">
          {failed ? <span>{thai ? 'อัปเดตค่าไม่ได้' : 'Readings could not refresh'}</span> : telemetryStatus}
        </div>
        <EdiCameraPresets language={language} preset={cameraView.preset}
          onPreset={preset => setCameraView(current => ({ preset, request: current.request + 1 }))} />
      </div>
      {selected && <EdiEquipmentDetails name={selected} language={language} payload={row?.payload}
        live={canAnimate} onClose={closeEquipment} />}
    </> : navigation}
    <Canvas frameloop="demand" dpr={[1, 1.5]} camera={{ position: [7, 5, 8], fov: 45 }}
      fallback={<p>{thai ? 'เบราว์เซอร์นี้ไม่รองรับ WebGL' : 'This browser does not support WebGL.'}</p>}>
      <ambientLight intensity={1.4} />
      <directionalLight position={[5, 8, 4]} intensity={2} />
      <Grid infiniteGrid fadeDistance={zone ? 14 : 30} position={[0, -0.01, 0]}
        cellColor={zone ? (theme === 'light' ? '#d8e1ea' : '#304260') : undefined}
        sectionColor={zone ? (theme === 'light' ? '#cad7e4' : '#425878') : undefined} />
      <OrbitControls ref={controls} makeDefault minDistance={embedded ? 2 : 0.5} maxDistance={25} target={[0, 1.5, 0]} />
      <Suspense fallback={<Html center><span className="twin-edi-status" role="status">{thai ? 'กำลังโหลดโมเดล 3D…' : 'Loading 3D model…'}</span></Html>}>
        <TwinModel view={view} language={language} embedded={embedded} controls={controls} payload={row?.payload} activeFlow={activeFlow}
          filter={filter} selected={selected} onSelect={openEquipment} fresh={canAnimate} cameraView={cameraView}
          onOpenDetail={() => {
            setFilter('all');
            setCameraView({ preset: 'overview', request: 0 });
            setView('EDI');
          }} />
      </Suspense>
    </Canvas>
  </section>;
}
