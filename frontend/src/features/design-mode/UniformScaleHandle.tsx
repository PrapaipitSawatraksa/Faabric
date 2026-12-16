import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import { Box3, Group } from 'three';
import type { Triple } from './catalog';

export function UniformScaleHandle({ target, scale, label, onScale }: {
  target: RefObject<Group>;
  scale: Triple;
  label: string;
  onScale: (values: Triple, gesture?: symbol) => void;
}) {
  const anchor = useRef<Group>(null);
  const bounds = useMemo(() => new Box3(), []);
  const gesture = useRef<{ id: number; x: number; y: number; scale: Triple; key: symbol }>();

  useFrame(() => {
    if (!target.current || !anchor.current) return;
    bounds.setFromObject(target.current);
    if (bounds.isEmpty()) return;
    anchor.current.position.copy(bounds.max);
  });

  function resize(initial: Triple, amount: number, key?: symbol) {
    const smallest = Math.min(...initial.map(Math.abs));
    const factor = Math.max(Math.exp(amount), smallest > 0 ? 0.01 / smallest : 0);
    onScale(initial.map(value => value ? value * factor : 0.01) as Triple, key);
  }

  return <group ref={anchor}>
    <Html center zIndexRange={[11, 10]}>
      <button className="design-uniform-scale" type="button" aria-label={label} title={label}
        onPointerDown={event => {
          if (event.button !== 0 || gesture.current) return;
          event.stopPropagation();
          event.currentTarget.setPointerCapture(event.pointerId);
          gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, scale, key: Symbol() };
        }}
        onPointerMove={event => {
          const start = gesture.current;
          if (!start || start.id !== event.pointerId) return;
          event.stopPropagation();
          resize(start.scale, (event.clientX - start.x - (event.clientY - start.y)) / 160, start.key);
        }}
        onPointerUp={event => event.stopPropagation()}
        onLostPointerCapture={() => { gesture.current = undefined; }}
        onClick={event => event.stopPropagation()}
        onKeyDown={event => {
          const directions = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 };
          const direction = directions[event.key as keyof typeof directions];
          if (!direction) return;
          event.preventDefault();
          resize(scale, direction * .05);
        }}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 19 19 5m-6 0h6v6M5 13v6h6" />
        </svg>
      </button>
    </Html>
  </group>;
}
