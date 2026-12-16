import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode, type RefObject } from 'react';
import { Grid, Html, OrbitControls, TransformControls, useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { Box3, type Box3Helper, Group, MathUtils, PerspectiveCamera, PropertyBinding, Sphere, Vector3, type Camera, type Object3D } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { catalog, floorSize, isWaterTankKind, type CameraView, type Equipment, type EquipmentKind, type ToolMode, type Triple } from './catalog';

import { PipeMesh, PipePorts, worldPort } from './ScenePipes';
import { availablePorts, pipeKey, portDirection, type PipeConnection, type Port, type PortEndpoint } from './pipeConnections';

import { pipeSocket } from './pipeSocket';
import { FloorPipe } from './FloorPipes';
import type { PipeGrab } from './usePipeGrab';
import { PipeBendHandle } from './PipeBendHandle';
import { canAttachRoute, extendRoute, grabRoutePoint, moveRouteBend, pipePointsWithApproaches, snapPipePoint, type GridPoint, type PipeRoute } from './pipeRoutes';

import type { Theme } from '../../shared/ThemeToggle';
import { loadDesignModel, modelPlacementOffset } from './designGlb';
import { UniformScaleHandle } from './UniformScaleHandle';
import { editModelAppearance } from './modelAppearance';

const sceneColors = {
  light: { background: '#f1f5ff', floor: '#eaf0ff', axis: '#778fc2', grid: '#c8d5f2' },
  dark: { background: '#080f27', floor: '#111c38', axis: '#718bc2', grid: '#324674' },
};

const viewpoints: Record<CameraView, Triple> = {
  perspective: [9, 8, 11],
  front: [0, 1.6, 15],
  side: [15, 1.6, 0],
  top: [0, 17, 0.01],
};

type ToggleValve = (id: string) => void;

type TankInterior = NonNullable<ReturnType<typeof tankInterior>>;
type ModelOverlay = { render: (insideTank3q: boolean, interior?: TankInterior) => ReactNode; shellOpacity?: number };

function hasTank3qInterior(object: Object3D) {
  return Boolean(object.getObjectByName('Water_fill_preview') && object.getObjectByName('Tank_3Q_shell'));
}

function ModelContents({ object, overlay, shellOpacity, color, interior }: {
  object: Object3D;
  interior?: TankInterior;
  overlay?: ModelOverlay;
  shellOpacity?: number;
  color?: string;
}) {
  const previewFill = object.getObjectByName('Water_fill_preview');
  const insideTank = hasTank3qInterior(object);
  const showSimulatedWater = insideTank && Boolean(overlay);
  const editing = color !== undefined || shellOpacity !== undefined;
  const appearance = useRef<ReturnType<typeof editModelAppearance>>();
  useLayoutEffect(() => {
    if (!editing) return;
    const editor = editModelAppearance(object);
    appearance.current = editor;
    return () => {
      editor.dispose();
      appearance.current = undefined;
    };
  }, [object, editing]);
  useLayoutEffect(() => {
    appearance.current?.update(color, shellOpacity);
  }, [object, color, shellOpacity]);
  useLayoutEffect(() => {
    if (!previewFill || !showSimulatedWater) return;
    const wasVisible = previewFill.visible;
    previewFill.visible = false;
    return () => { previewFill.visible = wasVisible; };
  }, [previewFill, showSimulatedWater]);

  return <><primitive object={object} />{overlay?.render(insideTank, interior)}</>;
}

function tankInterior(object: Object3D) {
  let shell: Object3D | undefined;
  object.traverse(part => { if (/^Tank_[1-6]Q_shell$/i.test(part.name)) shell = part; });
  const bounds = new Box3().setFromObject(shell ?? object);
  if (bounds.isEmpty()) return;
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());
  return { radius: Math.min(size.x, size.z) * .30, bottom: center.y - size.y * .39,
    height: size.y * .68, x: center.x, z: center.z };
}

function Model({ filename, overlay, shellOpacity, color, preserveScale, valveClosed }: {
  filename: string; overlay?: ModelOverlay; shellOpacity?: number; color?: string; preserveScale: boolean; valveClosed?: boolean;
}) {
  const { scene } = useGLTF('/models/' + filename);
  const model = useMemo(() => {
    const object = clone(scene);
    const bounds = new Box3().setFromObject(object);
    if (filename === catalog.valve.model) {
      const pivot = new Group();
      pivot.name = 'Valve handle pivot';
      pivot.position.x = -0.035 / 24;
      object.add(pivot);
      for (const name of ['Bent stainless lever', 'Blue molded handle', "D'AFA", 'Hex stem retaining nut', 'Stem top']) {
        const part = object.getObjectByName(name) ?? object.getObjectByName(PropertyBinding.sanitizeNodeName(name));
        if (part) pivot.attach(part);
      }
      return { object, pivot, offset: [0, 0.7 / 24, 0] as Triple, scale: 17.4 };
    }
    const center = bounds.getCenter(new Vector3());
    const size = bounds.getSize(new Vector3());
    // Measure the detached clone so the bounds never include scene placement or user scale.
    const interior = tankInterior(object);
    return { object, interior, offset: [-center.x, -bounds.min.y, -center.z] as Triple, scale: preserveScale ? 1 : 1.9 / (Math.max(size.x, size.y, size.z) || 1) };
  }, [scene, preserveScale, filename]);
  useFrame((_, delta) => {
    if (model.pivot) model.pivot.rotation.y = MathUtils.damp(
      model.pivot.rotation.y, valveClosed ? Math.PI / 2 : 0, 16, delta,
    );
  });

  return <>
    <group scale={model.scale}><group position={model.offset}><ModelContents color={color} object={model.object} interior={model.interior} overlay={overlay} shellOpacity={shellOpacity} /></group></group>
  </>;
}

function ImportedModel({ id, overlay, shellOpacity, color }: { id: string; overlay?: ModelOverlay; shellOpacity?: number; color?: string }) {
  const [loaded, setLoaded] = useState<{ model: Object3D; offset: Triple; interior?: TankInterior } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    loadDesignModel(id).then(scene => {
      if (!active) return;
      const model = clone(scene);
      setLoaded({ model, offset: modelPlacementOffset(model), interior: tankInterior(model) });
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [id]);
  if (!loaded) return <group userData={{ glbUnavailable: true }}>
    <Placeholder kind="custom" opacity={shellOpacity} />
    {failed && <Html position={[0, 1.4, 0]} center><span className="design-glb-error">GLB unavailable</span></Html>}
  </group>;
  return <>
    <group position={loaded.offset}><ModelContents color={color} object={loaded.model} interior={loaded.interior} overlay={overlay} shellOpacity={shellOpacity} /></group>
  </>;
}

function Placeholder({ kind, color = catalog[kind].color, opacity = 1 }: {
  kind: EquipmentKind;
  color?: string;
  opacity?: number;
}) {
  const transparency = { opacity, transparent: opacity < 1, depthWrite: opacity === 1 };
  if (kind === 'zone') {
    return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
      <planeGeometry args={[3.5, 2.5]} /><meshBasicMaterial color={color} transparent opacity={0.35 * opacity} depthWrite={false} />
    </mesh>;
  }
  if (kind === 'compressor') {
    return <group>
      <mesh position={[0, 0.09, 0]}><boxGeometry args={[1.72, 0.18, 1]} /><meshStandardMaterial {...transparency} color="#26394d" /></mesh>
      <mesh position={[0, 0.7, 0]}><boxGeometry args={[1.6, 1.05, 0.88]} /><meshStandardMaterial {...transparency} color={color} /></mesh>
      <mesh position={[0.42, 0.96, 0.456]}><boxGeometry args={[0.36, 0.24, 0.04]} /><meshStandardMaterial {...transparency} color="#26394d" /></mesh>
      {[0.36, 0.44, 0.52, 0.6].map(y => <mesh key={y} position={[-0.25, y, 0.45]}>
        <boxGeometry args={[0.56, 0.035, 0.04]} /><meshStandardMaterial {...transparency} color="#26394d" />
      </mesh>)}
    </group>;
  }
  if (kind === 'airTank') {
    return <group>
      <mesh position={[0, 0.89, 0]}><capsuleGeometry args={[0.44, 0.84, 8, 24]} /><meshStandardMaterial {...transparency} color={color} /></mesh>
      <mesh position={[0, 0.09, 0]}><cylinderGeometry args={[0.33, 0.33, 0.18, 24]} /><meshStandardMaterial {...transparency} color="#26394d" /></mesh>
      <mesh position={[0, 1.8, 0]}><cylinderGeometry args={[0.09, 0.09, 0.14, 16]} /><meshStandardMaterial {...transparency} color="#607d94" /></mesh>
    </group>;
  }
  if (kind === 'filter' || kind === 'tank' || kind === 'tank3q' || kind === 'ediTapWater' || isWaterTankKind(kind)) {
    return <mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.5, 0.5, 1.6, 24]} /><meshStandardMaterial {...transparency} color={color} /></mesh>;
  }
  if (kind === 'pipe' || kind === 'valve') {
    const radius = kind === 'pipe' ? 0.13 : 0.3;
    return <mesh position={[0, radius, 0]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[radius, radius, 1.7, 20]} /><meshStandardMaterial {...transparency} color={color} metalness={0.35} />
    </mesh>;
  }
  return <group>
    <mesh position={[0, 0.13, 0]}><boxGeometry args={[1.55, 0.26, 0.92]} /><meshStandardMaterial {...transparency} color="#45586a" /></mesh>
    <mesh position={[0, 0.64, 0]}><boxGeometry args={[1.35, 0.76, 0.74]} /><meshStandardMaterial {...transparency} color={color} /></mesh>
  </group>;
}

function SelectionBox({ target, color }: { target: RefObject<Group>; color: string }) {
  const bounds = useMemo(() => new Box3(), []);
  const helper = useRef<Box3Helper>(null);
  const lastUpdate = useRef(-Infinity);

  useFrame(({ clock }) => {
    if (!target.current || !helper.current || clock.elapsedTime - lastUpdate.current < 0.08) return;
    lastUpdate.current = clock.elapsedTime;
    bounds.setFromObject(target.current);
    helper.current.visible = !bounds.isEmpty();
    if (helper.current.visible) bounds.expandByScalar(0.035);
  });

  return <box3Helper ref={helper} args={[bounds, color]} visible={false} raycast={() => null} />;
}

function ModelNameTag({ target, name }: { target: RefObject<Group>; name: string }) {
  const anchor = useRef<Group>(null);
  const bounds = useMemo(() => new Box3(), []);
  const nextUpdate = useRef(0);

  useFrame(({ clock }) => {
    if (!target.current || !anchor.current || clock.elapsedTime < nextUpdate.current) return;
    nextUpdate.current = clock.elapsedTime + 0.08;
    bounds.setFromObject(target.current);
    if (bounds.isEmpty()) return;
    bounds.getCenter(anchor.current.position);
    anchor.current.position.y = bounds.max.y;
  }, -1);

  return <group ref={anchor} userData={{ excludeFromGlb: true }}>
    <Html center zIndexRange={[9, 0]} wrapperClass="design-model-tag-anchor">
      <span className="design-model-tag">{name}</span>
    </Html>
  </group>;
}

type TransformField = 'position' | 'rotation' | 'scale';

export type ChangeTransform = (id: string, field: TransformField, values: Triple, gesture?: symbol) => void;

function SceneItem({ item, selected, selectionColor, mode, onSelect, onChange, overlay, onToggleValve, valveLanguage, directValveControls, onValveHover }: {
  item: Equipment;
  overlay?: ModelOverlay;
  selected: boolean;
  selectionColor: string;
  mode: ToolMode;
  onSelect?: (id: string) => void;
  onChange?: ChangeTransform;
  onToggleValve?: ToggleValve;
  valveLanguage?: 'th' | 'en';
  directValveControls?: boolean;
  onValveHover?: (id: string, hovered: boolean) => void;
}) {
  const object = useRef<Group>(null!);
  const model = catalog[item.kind].model;
  const clickableValve = directValveControls && item.kind === 'valve' && !!onToggleValve;
  const shellOpacity = overlay?.shellOpacity ?? (item.shellTransparency === undefined ? undefined : 1 - item.shellTransparency / 100);

  const transformGesture = useRef<symbol>();

  function commitTransform() {
    const group = object.current;
    if (!group || !onChange || item.locked) return;
    const field = mode === 'translate' ? 'position' : mode === 'rotate' ? 'rotation' : 'scale';
    const values = field === 'rotation'
      ? [group.rotation.x, group.rotation.y, group.rotation.z].map(MathUtils.radToDeg) as Triple
      : group[field].toArray();
    onChange(item.id, field, values, transformGesture.current);
  }

  return <>
    <group ref={object} name={item.displayName ?? item.modelAsset?.name ?? item.kind + "-" + item.id} position={item.position} rotation={[...item.rotation.map(MathUtils.degToRad) as Triple, 'XYZ']} scale={item.scale}
      onPointerOver={clickableValve ? event => {
        event.stopPropagation();
        onValveHover?.(item.id, true);
      } : undefined}
      onPointerOut={clickableValve ? () => onValveHover?.(item.id, false) : undefined}
      onClick={event => {
        if (event.delta > 4) return;
        if (clickableValve && onToggleValve) {
          event.stopPropagation();
          onToggleValve(item.id);
          return;
        }
        if (!onSelect) return;
        event.stopPropagation();
        onSelect(item.id);
      }}>
      {item.modelAsset ? <ImportedModel color={item.color} key={item.modelAsset.id} id={item.modelAsset.id} overlay={overlay} shellOpacity={shellOpacity} /> : (
        <Suspense fallback={<group userData={{ glbUnavailable: true }}><Placeholder color={item.color} kind={item.kind} opacity={shellOpacity} /></group>}>
          {model ? <Model color={item.color} valveClosed={item.valveClosed} filename={model} preserveScale={isWaterTankKind(item.kind)} overlay={overlay} shellOpacity={shellOpacity} /> : <><Placeholder color={item.color} kind={item.kind} opacity={shellOpacity} />{overlay?.render(false)}</>}
        </Suspense>
      )}
    </group>
    {item.displayName && <ModelNameTag target={object} name={item.displayName} />}
    {selected && <group userData={{ excludeFromGlb: true }}>
      {item.kind === 'valve' && !item.modelAsset && onToggleValve && <Html position={[item.position[0], item.position[1] + 2 * Math.abs(item.scale[1]), item.position[2]]} center>
        <button type="button" className="design-model-tag" aria-pressed={!item.valveClosed} onClick={() => onToggleValve(item.id)}>
          {valveLanguage === 'th' ? (item.valveClosed ? 'วาล์วปิด · กดเปิด' : 'วาล์วเปิด · กดปิด') :
            (item.valveClosed ? 'Valve closed · Open' : 'Valve open · Close')}
        </button>
      </Html>}
      <SelectionBox target={object} color={selectionColor} />
      {mode === 'scale' && !item.locked && onChange && <UniformScaleHandle target={object} scale={item.scale}
        label={valveLanguage === 'th' ? 'ลากเพื่อปรับขนาดตามสัดส่วน' : 'Drag to scale proportionally'}
        onScale={(values, gesture) => onChange(item.id, 'scale', values, gesture)} />}
      {!item.locked && <TransformControls object={object} mode={mode} size={0.8} onObjectChange={commitTransform}
        onMouseDown={() => { transformGesture.current = Symbol(); }}
        onMouseUp={() => { transformGesture.current = undefined; }} />}
    </group>}
  </>;
}

export type CameraAction = 'fit' | 'in' | 'out';

export function DesignScene({
  items, pipes, routes, theme = 'light', drawing = false, draft = [], draftFrom, previewFlow = false, flowFilter, onDrawPort,
  selectedRoute, onRoute, connectMode = false, from = null, selectedPipe, onPipe, onPort, onMovePipeBend, bendLabel,
  onDragSource, onDropPipe, selectedId, mode = 'translate', view = 'perspective',
  viewRevision = 0, grid = true, twinFloor = false, frame, cameraAction, cameraRef, onSelect, onChange, onToggleValve, valveLanguage, directValveControls, onFloor, renderEquipmentOverlay, exportContentRef,
}: {
  items: Equipment[];
  theme?: Theme;
  pipes: PipeConnection[];
  routes: PipeRoute[];
  drawing?: boolean;
  draft?: GridPoint[];
  draftFrom?: PortEndpoint | null;
  previewFlow?: boolean;
  flowFilter?: (from?: string, to?: string) => boolean;
  onDrawPort?: (item: Equipment, port: Port) => void;
  selectedRoute?: string | null;
  onRoute?: (id: string) => void;
  connectMode?: boolean;
  from?: PortEndpoint | null;
  selectedPipe?: string | null;
  onPipe?: (id: string) => void;
  onMovePipeBend?: (type: 'route' | 'pipe', id: string, points: GridPoint[]) => void;
  bendLabel?: string;
  onPort?: (id: string, port: Port) => void;
  onDragSource?: (source: PortEndpoint) => void;
  onDropPipe?: (source: PortEndpoint, target: PortEndpoint | null) => void;
  selectedId?: string | null;
  mode?: ToolMode;
  view?: CameraView;
  viewRevision?: number;
  grid?: boolean;
  twinFloor?: boolean;
  frame?: { center: Triple; radius: number };
  cameraAction?: { kind: CameraAction } | null;
  cameraRef?: MutableRefObject<Camera | null>;
  exportContentRef?: MutableRefObject<Group | null>;
  onSelect?: (id: string) => void;
  onChange?: ChangeTransform;
  onToggleValve?: ToggleValve;
  valveLanguage?: 'th' | 'en';
  directValveControls?: boolean;
  onFloor?: (point: Vector3) => void;
  renderEquipmentOverlay?: (item: Equipment) => ModelOverlay | undefined;
}) {
  const colors = sceneColors[theme];
  const [hover, setHover] = useState<GridPoint | null>(null);
  const [bendPreview, setBendPreview] = useState<{ type: 'route' | 'pipe'; id: string; index?: number; point?: GridPoint; points: GridPoint[] } | null>(null);
  useEffect(() => setBendPreview(null), [selectedPipe, selectedRoute, drawing, connectMode]);
  const preview = drawing && hover ? extendRoute(draft, hover).slice(Math.max(draft.length - 1, 0)) : [];
  const byId = new Map(items.map(item => [item.id, item]));
  function endpoint(id: string | undefined, port: Port) {
    const item = id ? byId.get(id) : undefined;
    return item ? pipeSocket(item, port) : null;
  }

  function bendHandle(type: 'route' | 'pipe', id: string, points: GridPoint[], index: number) {
    if (!onMovePipeBend || !bendLabel) return null;
    const point = points[index];
    const displayPoint = bendPreview?.type === type && bendPreview.id === id && bendPreview.index === index
      ? bendPreview.point ?? point : point;
    return <PipeBendHandle key={type + id + ':' + index} point={point} displayPoint={displayPoint}
      label={bendLabel + ' ' + (index + 1)}
      onPreview={next => setBendPreview(next ? { type, id, index, point: next, points: moveRouteBend(points, index, next) } : null)}
      onCommit={next => {
        const changed = moveRouteBend(points, index, next);
        if (changed !== points) onMovePipeBend(type, id, changed);
      }} />;
  }

  function grabPipe(type: 'route' | 'pipe', id: string, points: GridPoint[],
    start?: ReturnType<typeof endpoint>, end?: ReturnType<typeof endpoint>): PipeGrab | undefined {
    if (drawing || connectMode || !onMovePipeBend) return undefined;
    return hit => {
      const editable = pipePointsWithApproaches(points, start ? snapPipePoint(start.lead.x, start.lead.z) : undefined,
        end ? snapPipePoint(end.lead.x, end.lead.z) : undefined);
      const grab = grabRoutePoint(editable, hit.x, hit.z);
      const anchor = grab.points[grab.index];
      let lastPoint = anchor;
      let edited = grab.points;
      return {
        move(offset) {
          const next = snapPipePoint(anchor[0] + offset.x, anchor[1] + offset.z);
          if (next[0] === lastPoint[0] && next[1] === lastPoint[1]) return;
          lastPoint = next;
          edited = moveRouteBend(grab.points, grab.index, next);
          setBendPreview(edited === grab.points ? null : { type, id, points: edited });
        },
        finish(commit) {
          setBendPreview(null);
          if (!commit || edited === grab.points) return;
          onMovePipeBend(type, id, edited);
          if (type === 'route') onRoute?.(id);
          else onPipe?.(id);
        },
      };
    };
  }

  function pipePoints(pipe: PipeConnection) {
    return pipe.waypoints ?? (pipe.bend ? [pipe.bend] : []);
  }

  const routeToEdit = routes.find(route => route.id === selectedRoute);
  const pipeToEdit = pipes.find(pipe => pipeKey(pipe.from, pipe.fromPort) === selectedPipe);
  const startEdit = pipeToEdit && endpoint(pipeToEdit.from, pipeToEdit.fromPort ?? 'out');
  const endEdit = pipeToEdit && endpoint(pipeToEdit.to, pipeToEdit.toPort ?? 'in');
  const pipeMidpoint = startEdit && endEdit
    ? snapPipePoint((startEdit.lead.x + endEdit.lead.x) / 2, (startEdit.lead.z + endEdit.lead.z) / 2) : null;

  const { camera, controls, size, gl } = useThree();
  const [hoveredValve, setHoveredValve] = useState<string>();
  const valveHovered = directValveControls && items.some(item => item.id === hoveredValve && item.kind === 'valve');
  useEffect(() => {
    if (!valveHovered) return;
    const canvas = gl.domElement;
    const previous = canvas.style.cursor;
    canvas.style.cursor = 'pointer';
    return () => { canvas.style.cursor = previous; };
  }, [gl, valveHovered]);
  const [frameX, frameY, frameZ] = frame?.center ?? [];
  const frameRadius = frame?.radius;
  const frameAspect = frame ? size.width / Math.max(1, size.height) : 0;
  const orbit = controls as unknown as {
    target: Vector3;
    minDistance: number;
    maxDistance: number;
    update(): void;
  } | null;
  const handledCameraAction = useRef<typeof cameraAction>(null);

  useEffect(() => {
    if (!cameraRef) return;
    cameraRef.current = camera;
    return () => { cameraRef.current = null; };
  }, [camera, cameraRef]);

  useEffect(() => {
    if (!orbit) return;
    if (frameRadius !== undefined && frameX !== undefined && frameY !== undefined && frameZ !== undefined) {
      const verticalHalfAngle = MathUtils.degToRad(44 / 2);
      if (frameAspect <= 0) return;
      const horizontalHalfAngle = Math.atan(Math.tan(verticalHalfAngle) * frameAspect);
      const distance = frameRadius / Math.sin(Math.min(verticalHalfAngle, horizontalHalfAngle)) * 1.15;
      const direction = new Vector3(...viewpoints[view]).normalize();
      orbit.target.set(frameX, frameY, frameZ);
      camera.position.copy(orbit.target).addScaledVector(direction, distance);
    } else {
      camera.position.set(...viewpoints[view]);
      orbit.target.set(0, view === 'top' ? 0 : 1, 0);
    }
    orbit.update();
  }, [camera, orbit, view, viewRevision, frameX, frameY, frameZ, frameRadius, frameAspect]);

  useEffect(() => {
    if (!orbit || !cameraAction || handledCameraAction.current === cameraAction) return;
    if (!(camera instanceof PerspectiveCamera)) return;
    handledCameraAction.current = cameraAction;

    const offset = camera.position.clone().sub(orbit.target);
    let distance = offset.length();
    if (cameraAction.kind === 'fit') {
      const content = exportContentRef?.current;
      if (!content) return;
      const bounds = new Box3();
      for (const child of content.children) {
        if (!child.userData.excludeFromGlb) bounds.expandByObject(child);
      }
      if (bounds.isEmpty()) return;
      const { center, radius } = bounds.getBoundingSphere(new Sphere());
      const halfAngle = MathUtils.degToRad(camera.getEffectiveFOV() / 2);
      const horizontalHalfAngle = Math.atan(Math.tan(halfAngle) * camera.aspect);
      distance = radius / Math.sin(Math.min(halfAngle, horizontalHalfAngle)) * 1.45;
      orbit.target.copy(center);
    } else {
      distance *= cameraAction.kind === 'in' ? 0.8 : 1.25;
    }
    camera.position.copy(orbit.target).addScaledVector(
      offset.normalize(),
      MathUtils.clamp(distance, orbit.minDistance, orbit.maxDistance),
    );
    orbit.update();
  }, [camera, cameraAction, exportContentRef, orbit]);

  return <>
    {!twinFloor && <color attach="background" args={[colors.background]} />}
    <ambientLight intensity={1.4} />
    <directionalLight position={[6, 12, 5]} intensity={2} />
    <OrbitControls makeDefault minDistance={2} maxDistance={frame ? Math.max(75, frame.radius * 24) : 75} maxPolarAngle={Math.PI / 2 - 0.02} />
    {grid && (twinFloor
      ? <Grid infiniteGrid fadeDistance={30} position={[0, -0.01, 0]} />
      : <gridHelper args={[floorSize, floorSize, colors.axis, colors.grid]} />)}
    <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}
      onPointerMove={drawing ? event => {
        const point = snapPipePoint(event.point.x, event.point.z);
        setHover(current => current?.[0] === point[0] && current[1] === point[1] ? current : point);
      } : undefined}
      onPointerOut={drawing ? () => setHover(null) : undefined}
      onClick={event => {
      if (event.delta <= 4) onFloor?.(event.point);
    }}>
      <planeGeometry args={[floorSize, floorSize]} />
      <meshBasicMaterial color={colors.floor} visible={!twinFloor} />
    </mesh>
    {drawing && <>
      <FloorPipe points={draft} start={endpoint(draftFrom?.id, draftFrom?.port ?? 'out')} />
      <FloorPipe points={preview} preview />
      {items.map(item => availablePorts(item).map(port => {
        const direction = portDirection(port);
        if (direction !== (draftFrom ? 'in' : 'out') || (!draftFrom && draft.length > 0)) return null;
        const available = direction === 'out'
          ? canAttachRoute(items, pipes, routes, item.id, undefined, port)
          : canAttachRoute(items, pipes, routes, draftFrom?.id, item.id, draftFrom?.port, port);
        const position = available ? worldPort(item, port) : null;
        return position && <Html key={item.id + port} position={position} center zIndexRange={[50, 10]}>
          <button type="button" className={'design-port design-port-anchor design-draw-port design-port-' + direction}
            aria-label={port.toUpperCase() + ' #' + item.id}
            onPointerDown={event => event.stopPropagation()} onClick={event => {
              event.stopPropagation();
              onDrawPort?.(item, port);
            }}><span>{port.toUpperCase()}</span></button>
        </Html>;
      }))}
    </>}
    {!drawing && onPort && onDragSource && onDropPipe && items.map(item =>
      (connectMode || item.id === selectedId) && <PipePorts key={item.id} item={item} pipes={pipes} routes={routes}
        from={from} onPort={onPort} onDragSource={onDragSource} onDropPipe={onDropPipe} />)}
    {!drawing && !connectMode && routeToEdit?.points.map((_, index) => {
      const previous = routeToEdit.points[index - 1];
      const next = routeToEdit.points[index + 1];
      const isCorner = previous && next && previous[0] !== next[0] && previous[1] !== next[1];
      return (routeToEdit.points.length === 1 || isCorner) && bendHandle('route', routeToEdit.id, routeToEdit.points, index);
    })}
    {!drawing && !connectMode && pipeToEdit && pipeMidpoint && (() => {
      const points = pipePoints(pipeToEdit);
      const editable = points.length ? points : [pipeMidpoint];
      return editable.map((_, index) => bendHandle('pipe', pipeKey(pipeToEdit.from, pipeToEdit.fromPort), editable, index));
    })()}
    <group ref={exportContentRef} name="FAABRIC Design">
      {routes.map(route => {
        const start = endpoint(route.from, route.fromPort ?? 'out');
        const end = endpoint(route.to, route.toPort ?? 'in');
        return <FloorPipe key={route.id} points={bendPreview?.type === 'route' && bendPreview.id === route.id
          ? bendPreview.points : route.points} onGrab={grabPipe('route', route.id, route.points, start, end)}
          start={start} end={end} flow={previewFlow && (flowFilter?.(route.from, route.to) ?? true)}
          active={selectedRoute === route.id} color={route.color} diameterScale={route.diameterScale} onSelect={drawing || !onRoute ? undefined : () => onRoute(route.id)} />;
      })}
      {pipes.map(pipe => {
        const source = byId.get(pipe.from);
        const target = byId.get(pipe.to);
        const key = pipeKey(pipe.from, pipe.fromPort);
        return source && target && <PipeMesh key={key} source={source} target={target}
          fromPort={pipe.fromPort} toPort={pipe.toPort}
          waypoints={bendPreview?.type === 'pipe' && bendPreview.id === key ? bendPreview.points : pipePoints(pipe)}
          onGrab={grabPipe('pipe', key, pipePoints(pipe), pipeSocket(source, pipe.fromPort ?? 'out'), pipeSocket(target, pipe.toPort ?? 'in'))}
          flow={previewFlow && (flowFilter?.(pipe.from, pipe.to) ?? true)}
          color={pipe.color} diameterScale={pipe.diameterScale} selected={selectedPipe === key} onSelect={drawing || !onPipe ? undefined : () => onPipe(key)} />;
      })}
      {items.map(item => <SceneItem key={item.id} item={item} selectionColor={theme === 'dark' ? '#69d8ff' : '#004cb4'} overlay={renderEquipmentOverlay?.(item)} selected={!drawing && !connectMode && item.id === selectedId} mode={mode} onSelect={drawing ? undefined : onSelect} onChange={onChange} onToggleValve={onToggleValve} valveLanguage={valveLanguage} directValveControls={directValveControls}
        onValveHover={(id, hovered) => setHoveredValve(current => hovered ? id : current === id ? undefined : current)} />)}
    </group>
  </>;
}
