import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CurvePath, LineCurve3, Object3D, Vector3, type InstancedMesh } from 'three';

export function FlowDots({ points, radius, speed = 1.6, spacing = 0.9, animateOnDemand = false }: {
  points: Vector3[];
  radius: number;
  speed?: number;
  spacing?: number;
  animateOnDemand?: boolean;
}) {
  const mesh = useRef<InstancedMesh>(null);
  const distance = useRef(0);
  const marker = useMemo(() => new Object3D(), []);
  const path = useMemo(() => {
    const curve = new CurvePath<Vector3>();
    for (let index = 1; index < points.length; index++) {
      if (!points[index].equals(points[index - 1])) {
        curve.add(new LineCurve3(points[index - 1], points[index]));
      }
    }
    return curve;
  }, [points]);
  const length = path.getLength();
  const count = Math.max(1, Math.min(48, Math.ceil(length / spacing)));

  useFrame(({ clock, invalidate }, delta) => {
    if (!mesh.current || length === 0) return;
    const traveled = animateOnDemand ? distance.current + Math.min(delta, 0.1) * speed : clock.elapsedTime * speed;
    distance.current = traveled % length;
    for (let index = 0; index < count; index++) {
      marker.position.copy(path.getPoint((distance.current / length + index / count) % 1));
      marker.updateMatrix();
      mesh.current.setMatrixAt(index, marker.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    if (animateOnDemand) invalidate();
  });

  if (!length) return null;
  return <instancedMesh userData={{ excludeFromGlb: true }} key={count} ref={mesh} args={[undefined, undefined, count]}
    frustumCulled={false} raycast={() => null}>
    <sphereGeometry args={[radius, 8, 6]} />
    <meshBasicMaterial color="#dffcff" />
  </instancedMesh>;
}
