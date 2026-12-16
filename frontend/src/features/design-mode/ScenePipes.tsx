import { useRef, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { Html } from '@react-three/drei';
import { canAttachRoute, type GridPoint, type PipeRoute } from './pipeRoutes';
import type { Equipment } from './catalog';
import { availablePorts, isPort, portDirection, type PipeConnection, type Port, type PortEndpoint } from './pipeConnections';

import { pipeSocket, worldPort } from './pipeSocket';
import { floorPipePath, PipePath } from './FloorPipes';
import type { PipeGrab } from './usePipeGrab';
export { worldPort } from './pipeSocket';

export function PipeMesh({ source, target, fromPort = 'out', toPort = 'in', selected, flow, onSelect, color, waypoints, onGrab, diameterScale = 1 }: {
  source: Equipment;
  target: Equipment;
  fromPort?: Port;
  toPort?: Port;
  selected: boolean;
  flow?: boolean;
  onSelect?: () => void;
  color?: string;
  waypoints?: GridPoint[];
  onGrab?: PipeGrab;
  diameterScale?: number;
}) {
  const start = pipeSocket(source, fromPort);
  const end = pipeSocket(target, toPort);
  if (!start || !end) return null;
  const path = waypoints?.length ? floorPipePath(waypoints, start, end) : [start.seat, start.lead, end.lead, end.seat];
  return <PipePath path={path} onGrab={onGrab}
    radius={Math.min(start.radius, end.radius) * diameterScale} active={selected} complete flow={flow} onSelect={onSelect} color={color} />;
}

type PipeDrag = {
  pointerId: number;
  startX: number;
  startY: number;
  dragging: boolean;
};

function PortButton({ id, port, active, onPort, onDragSource, onDropPipe }: {
  id: string;
  port: Port;
  active: boolean;
  onPort: (id: string, port: Port) => void;
  onDragSource: (source: PortEndpoint) => void;
  onDropPipe: (source: PortEndpoint, target: PortEndpoint | null) => void;
}) {
  const direction = portDirection(port);
  const drag = useRef<PipeDrag | null>(null);
  const skipClick = useRef(false);
  const [preview, setPreview] = useState<{ x: number; y: number; startX: number; startY: number } | null>(null);

  function start(event: PointerEvent<HTMLButtonElement>) {
    event.stopPropagation();
    if (event.button !== 0 || !event.isPrimary) return;

    skipClick.current = false;
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dragging: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    event.stopPropagation();

    const { clientX: x, clientY: y } = event;
    if (!gesture.dragging) {
      if (Math.hypot(x - gesture.startX, y - gesture.startY) < 5) return;
      gesture.dragging = true;
      skipClick.current = true;
      onDragSource({ id, port });
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    setPreview({ x, y, startX: bounds.left + bounds.width / 2, startY: bounds.top + bounds.height / 2 });
  }

  function finish(event: PointerEvent<HTMLButtonElement>, cancelled: boolean) {
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;

    event.stopPropagation();
    drag.current = null;
    setPreview(null);
    if (!gesture.dragging) return;

    // Pointer capture keeps the origin receiving events; hit test the destination separately.
    const target = cancelled ? null : document.elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLButtonElement>('[data-design-pipe-item]')?.dataset;
    const targetId = target?.designPipeItem;
    const targetPort = target?.designPort;
    onDropPipe({ id, port }, targetId && isPort(targetPort) ? { id: targetId, port: targetPort } : null);
  }

  return <>
    <button type="button" className={'design-port design-port-anchor design-port-' + direction}
      data-design-pipe-item={id}
      data-design-port={port}
      aria-label={port.toUpperCase() + ' #' + id} aria-pressed={active}
      onPointerDown={start} onPointerMove={move}
      onPointerUp={event => finish(event, false)} onPointerCancel={event => finish(event, true)}
      onLostPointerCapture={event => finish(event, true)}
      onClick={event => {
        event.stopPropagation();
        if (skipClick.current && event.detail !== 0) {
          skipClick.current = false;
          return;
        }
        onPort(id, port);
      }}><span>{port.toUpperCase()}</span></button>
    {preview && createPortal(
      <svg className="design-pipe-drag-preview" aria-hidden="true">
        <line x1={preview.startX} y1={preview.startY} x2={preview.x} y2={preview.y}
          stroke="#1688b9" strokeWidth={3} strokeDasharray="7 5" strokeLinecap="round" />
      </svg>,
      document.body,
    )}
  </>;
}

export function PipePorts({ item, pipes, routes, from, onPort, onDragSource, onDropPipe }: {
  item: Equipment;
  pipes: PipeConnection[];
  routes: PipeRoute[];
  from: PortEndpoint | null;
  onPort: (id: string, port: Port) => void;
  onDragSource: (source: PortEndpoint) => void;
  onDropPipe: (source: PortEndpoint, target: PortEndpoint | null) => void;
}) {
  return availablePorts(item).map(port => {
    const direction = portDirection(port);
    const free = direction === 'out'
      ? canAttachRoute([item], pipes, routes, item.id, undefined, port)
      : canAttachRoute([item], pipes, routes, undefined, item.id, undefined, port);
    const position = worldPort(item, port);
    return position && <Html key={port} position={position} center zIndexRange={[50, 10]}>
      {free ? <PortButton id={item.id} port={port} active={from?.id === item.id && from.port === port}
        onPort={onPort} onDragSource={onDragSource} onDropPipe={onDropPipe} />
        : <span className={'design-port design-port-anchor is-connected design-port-' + direction}
            title={port.toUpperCase()}><span>{port.toUpperCase()}</span></span>}
    </Html>;
  });
}
