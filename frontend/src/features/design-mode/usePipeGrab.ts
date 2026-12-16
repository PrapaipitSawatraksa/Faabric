import { useEffect, useRef } from 'react';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { Plane, Vector3 } from 'three';

export type PipeGrab = (point: Vector3) => {
  move: (offset: Vector3) => void;
  finish: (commit: boolean) => void;
};

type Gesture = {
  id: number;
  origin: Vector3;
  x: number;
  y: number;
  action: ReturnType<PipeGrab>;
  release: () => void;
};

export function usePipeGrab(onGrab?: PipeGrab) {
  const controls = useThree(state => state.controls) as { enabled: boolean } | null;
  const gesture = useRef<Gesture | null>(null);
  const floor = useRef(new Plane(new Vector3(0, 1, 0), 0));
  const skipClick = useRef(false);

  function finish(commit: boolean) {
    const active = gesture.current;
    if (!active) return;
    gesture.current = null;
    active.release();
    active.action.finish(commit && skipClick.current);
  }

  useEffect(() => () => {
    const active = gesture.current;
    gesture.current = null;
    active?.release();
  }, []);

  if (!onGrab) return { skipClick };
  return {
    skipClick,
    onPointerDown(event: ThreeEvent<PointerEvent>) {
      if (event.button !== 0 || !event.isPrimary || gesture.current) return;
      const origin = event.ray.intersectPlane(floor.current, new Vector3());
      const target = event.target as unknown as { setPointerCapture?: (id: number) => void };
      const dom = event.nativeEvent.target;
      if (!origin || !target?.setPointerCapture) return;
      event.stopPropagation();
      skipClick.current = false;
      const previousEnabled = controls?.enabled;
      target.setPointerCapture(event.pointerId);
      if (controls) controls.enabled = false;
      const onCaptureLost = (e: Event) => {
        if ((e as PointerEvent).pointerId === event.pointerId) finish(false);
      };
      dom?.addEventListener('lostpointercapture', onCaptureLost);
      dom?.addEventListener('pointercancel', onCaptureLost);
      gesture.current = {
        id: event.pointerId, origin, x: event.clientX, y: event.clientY, action: onGrab(event.point),
        release() {
          dom?.removeEventListener('lostpointercapture', onCaptureLost);
          dom?.removeEventListener('pointercancel', onCaptureLost);
          if (controls && previousEnabled !== undefined) controls.enabled = previousEnabled;
        },
      };
    },
    onPointerMove(event: ThreeEvent<PointerEvent>) {
      const active = gesture.current;
      if (!active || active.id !== event.pointerId) return;
      event.stopPropagation();
      if (!skipClick.current && Math.hypot(event.clientX - active.x, event.clientY - active.y) < 4) return;
      skipClick.current = true;
      const position = event.ray.intersectPlane(floor.current, new Vector3());
      if (position) active.action.move(position.sub(active.origin));
    },
    onPointerUp(event: ThreeEvent<PointerEvent>) {
      if (gesture.current?.id !== event.pointerId) return;
      event.stopPropagation();
      finish(true);
    },
  };
}
