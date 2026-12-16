import { useRef, type PointerEvent } from 'react';
import { Html } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { Plane, Raycaster, Vector2, Vector3 } from 'three';
import { snapPipePoint, type GridPoint } from './pipeRoutes';
import { floorPipeHeight } from './FloorPipes';

const floorPlane = new Plane(new Vector3(0, 1, 0), -floorPipeHeight);
const offsets: Record<string, GridPoint> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

export function PipeBendHandle({ point, displayPoint, label, onPreview, onCommit }: {
  point: GridPoint;
  displayPoint: GridPoint;
  label: string;
  onPreview: (point: GridPoint | null) => void;
  onCommit: (point: GridPoint) => void;
}) {
  const { camera, gl } = useThree();
  const drag = useRef<{ id: number; start: Vector3; point: GridPoint; result: GridPoint } | null>(null);

  function floorAt(event: PointerEvent<HTMLButtonElement>) {
    const bounds = gl.domElement.getBoundingClientRect();
    const pointer = new Vector2(
      2 * (event.clientX - bounds.left) / bounds.width - 1,
      1 - 2 * (event.clientY - bounds.top) / bounds.height,
    );
    const raycaster = new Raycaster();
    raycaster.setFromCamera(pointer, camera);
    return raycaster.ray.intersectPlane(floorPlane, new Vector3());
  }

  function finish(event: PointerEvent<HTMLButtonElement>, commit: boolean) {
    const gesture = drag.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    event.stopPropagation();
    drag.current = null;
    onPreview(null);
    if (commit && (gesture.result[0] !== gesture.point[0] || gesture.result[1] !== gesture.point[1])) onCommit(gesture.result);
  }

  return <Html center position={[displayPoint[0], floorPipeHeight + 0.035, displayPoint[1]]} zIndexRange={[49, 11]}>
    <button type="button" className="design-pipe-bend" aria-label={label} title={label}
      onPointerDown={event => {
        event.stopPropagation();
        if (event.button !== 0 || !event.isPrimary) return;
        const start = floorAt(event);
        if (!start) return;
        drag.current = { id: event.pointerId, start, point, result: point };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const gesture = drag.current;
        if (!gesture || gesture.id !== event.pointerId) return;
        event.stopPropagation();
        const position = floorAt(event);
        if (!position) return;
        const next = snapPipePoint(gesture.point[0] + position.x - gesture.start.x, gesture.point[1] + position.z - gesture.start.z);
        if (next[0] === gesture.result[0] && next[1] === gesture.result[1]) return;
        gesture.result = next;
        onPreview(next);
      }}
      onPointerUp={event => finish(event, true)}
      onPointerCancel={event => finish(event, false)}
      onLostPointerCapture={event => finish(event, false)}
      onKeyDown={event => {
        const offset = offsets[event.key];
        if (!offset || drag.current) return;
        event.preventDefault();
        event.stopPropagation();
        onCommit(snapPipePoint(point[0] + offset[0], point[1] + offset[1]));
      }}
      onClick={event => event.stopPropagation()}>◆</button>
  </Html>;
}
