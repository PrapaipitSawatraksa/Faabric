import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { maxWidgetHeight, minWidgetColumns, minWidgetHeight, widgetGridColumns, type Widget, type WidgetDimensions } from './dashboardLayouts';

type DropTarget = { card: HTMLElement; after: boolean };
type Gesture = {
  pointer: number;
  kind: 'move' | 'resize';
  x: number;
  y: number;
  height: number;
  span: number;
  columns: number;
  step: number;
  grid: HTMLElement;
  card: HTMLElement;
  target?: DropTarget;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function findDrop(gesture: Gesture, x: number, y: number): DropTarget | undefined {
  const card = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-widget-id]');
  if (!card || card === gesture.card || card.parentElement !== gesture.grid) return;
  const box = card.getBoundingClientRect();
  const vertical = gesture.columns === 1 || box.width >= gesture.step * (gesture.columns - 0.5);
  return { card, after: vertical ? y > box.top + box.height / 2 : x > box.left + box.width / 2 };
}

function clearGesture(gesture: Gesture | null) {
  gesture?.target?.card.removeAttribute('data-widget-drop');
  gesture?.card.removeAttribute('data-widget-dragging');
}

function resizeAt(gesture: Gesture, x: number, y: number): WidgetDimensions {
  const result: WidgetDimensions = {};
  const deltaX = x - gesture.x;
  const deltaY = y - gesture.y;
  if (gesture.columns > 1 && Math.abs(deltaX) >= gesture.step / 2) {
    const span = clamp(gesture.span + Math.round(deltaX / gesture.step), 1, gesture.columns);
    if (span !== gesture.span) {
      result.columns = clamp(Math.round(span * widgetGridColumns / gesture.columns), minWidgetColumns, widgetGridColumns);
    }
  }
  if (Math.abs(deltaY) >= 4) result.height = clamp(Math.round(gesture.height + deltaY), minWidgetHeight, maxWidgetHeight);
  return result;
}

export function useWidgetPointerLayout({ onDrop, onResize }: {
  onDrop?: (target: Widget, after: boolean) => void;
  onResize?: (dimensions: WidgetDimensions) => void;
}) {
  const cardRef = useRef<HTMLElement>(null);
  const active = useRef<Gesture | null>(null);
  const [preview, setPreview] = useState<WidgetDimensions>({});

  useEffect(() => () => clearGesture(active.current), []);

  function start(kind: Gesture['kind'], event: PointerEvent<HTMLButtonElement>) {
    const card = cardRef.current;
    const grid = card?.parentElement;
    if (!card || !grid || event.button !== 0 || active.current) return;
    const style = getComputedStyle(grid);
    const tracks = style.gridTemplateColumns.split(/\s+/);
    const step = (parseFloat(tracks[0]) || grid.clientWidth) + (parseFloat(style.columnGap) || 0);
    const box = card.getBoundingClientRect();
    const gap = parseFloat(style.columnGap) || 0;
    active.current = { kind, card, grid, step, pointer: event.pointerId, x: event.clientX, y: event.clientY,
      height: box.height, columns: tracks.length, span: Math.round((box.width + gap) / step) };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (kind === 'move') card.dataset.widgetDragging = 'true';
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const gesture = active.current;
    if (!gesture || gesture.pointer !== event.pointerId) return;
    if (gesture.kind === 'resize') {
      setPreview(resizeAt(gesture, event.clientX, event.clientY));
      return;
    }
    gesture.target?.card.removeAttribute('data-widget-drop');
    gesture.target = findDrop(gesture, event.clientX, event.clientY);
    if (gesture.target) gesture.target.card.dataset.widgetDrop = gesture.target.after ? 'after' : 'before';
  }

  function end(event: PointerEvent<HTMLButtonElement>, commit: boolean) {
    const gesture = active.current;
    if (!gesture || gesture.pointer !== event.pointerId) return;
    active.current = null;
    clearGesture(gesture);
    setPreview({});
    if (!commit) return;
    if (gesture.kind === 'move') {
      const target = findDrop(gesture, event.clientX, event.clientY);
      if (target?.card.dataset.widgetId) onDrop?.(target.card.dataset.widgetId as Widget, target.after);
    } else {
      const dimensions = resizeAt(gesture, event.clientX, event.clientY);
      if (dimensions.columns !== undefined || dimensions.height !== undefined) onResize?.(dimensions);
    }
  }

  function handle(kind: Gesture['kind']) {
    return {
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => start(kind, event),
      onPointerMove: move,
      onPointerUp: (event: PointerEvent<HTMLButtonElement>) => end(event, true),
      onPointerCancel: (event: PointerEvent<HTMLButtonElement>) => end(event, false),
      onLostPointerCapture: (event: PointerEvent<HTMLButtonElement>) => end(event, false),
    };
  }

  return { cardRef, preview, handle };
}
