import { useMemo, useRef } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { BufferAttribute, DynamicDrawUsage, Vector2, type Mesh } from 'three';
import { tank3qInterior, tank3qSurface } from './tank3qWater';
import type { Language } from '../../shared/i18n';
import type { WaterPlayback } from './useWaterPlayback';

const segments = 64;
const tankProfile = tank3qInterior.map(({ radius, height }) => new Vector2(radius, height));
const inset = 0.003;

function Tank3qWater({ snapshot }: { snapshot: WaterPlayback['snapshot'] }) {
  const water = useRef<Mesh>(null);
  const surface = useRef<Mesh>(null);
  const lastLevel = useRef(-1);

  useFrame(() => {
    if (!water.current || !surface.current || lastLevel.current === snapshot.current.level) return;
    const level = snapshot.current.level;
    lastLevel.current = level;
    water.current.visible = surface.current.visible = level > 0;
    if (level <= 0) return;

    const fill = tank3qSurface(level);
    const positions = water.current.geometry.getAttribute('position') as BufferAttribute;
    positions.setUsage(DynamicDrawUsage);
    for (let segment = 0; segment <= segments; segment++) {
      const angle = segment / segments * 2 * Math.PI;
      for (let ring = 0; ring < tank3qInterior.length; ring++) {
        const profile = tank3qInterior[ring];
        const point = profile.height < fill.height ? profile : fill;
        const radius = point.radius - inset;
        positions.setXYZ(segment * tank3qInterior.length + ring,
          radius * Math.sin(angle), point.height, radius * Math.cos(angle));
      }
    }
    positions.needsUpdate = true;
    surface.current.position.y = fill.height;
    surface.current.scale.setScalar(fill.radius - inset);
  });

  return <>
    <mesh ref={water} visible={false} frustumCulled={false}>
      <latheGeometry args={[tankProfile, segments]} />
      <meshBasicMaterial color="#1687be" />
    </mesh>
    <mesh ref={surface} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[1, segments]} />
      <meshBasicMaterial color="#66cbe6" />
    </mesh>
  </>;
}

export function TankLevelOverlay({ snapshot, language, tankId, insideTank3q, interior }: {
  snapshot: WaterPlayback['snapshot'];
  language: Language;
  tankId: string;
  insideTank3q: boolean;
  interior?: { radius: number; bottom: number; height: number; x: number; z: number };
}) {
  const { radius, bottom, height, x, z } = interior ?? { radius: .43, bottom: .12, height: 1.34, x: 0, z: 0 };
  const fill = useRef<Mesh>(null);
  const label = useRef<HTMLSpanElement>(null);
  const lastValue = useRef('');
  const format = useMemo(() => new Intl.NumberFormat(language === 'th' ? 'th-TH' : 'en', {
    maximumFractionDigits: 2,
  }), [language]);

  useFrame(() => {
    const { level, volume } = snapshot.current;
    if (fill.current) {
      const filledHeight = height * level / 100;
      fill.current.scale.y = filledHeight;
      fill.current.position.y = bottom + filledHeight / 2;
      fill.current.visible = filledHeight > 0;
    }
    const value = format.format(level) + '% · ' + format.format(volume) + ' m³';
    if (label.current && (lastValue.current !== value || label.current.textContent !== value)) {
      label.current.textContent = value;
      lastValue.current = value;
    }
  });

  return <group position={[insideTank3q ? 0 : x, 0, insideTank3q ? 0 : z]}>
    {insideTank3q ? <Tank3qWater snapshot={snapshot} /> : <mesh ref={fill} visible={false}>
      <cylinderGeometry args={[radius, radius, 1, 48]} />
      <meshBasicMaterial color="#0daacc" />
    </mesh>}
    <Html position={[0, insideTank3q ? 1.98 : bottom + height + 0.25, 0]} center zIndexRange={[40, 0]} pointerEvents="none">
      <span className="saved-simulation-tank-label">
        <span>{language === 'th' ? 'ถังน้ำ' : 'Water tank'} #{tankId}</span>
        <span ref={label}>{format.format(snapshot.current.level)}% · {format.format(snapshot.current.volume)} m³</span>
      </span>
    </Html>
  </group>;
}
