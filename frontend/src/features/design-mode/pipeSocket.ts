import { Euler, Vector3, MathUtils } from 'three';
import { isWaterTankKind, type Equipment, type Port } from './catalog';
import { portPosition, portDirection } from './pipeConnections';

export function pipeSocket(item: Equipment, port: Port) {
  const local = portPosition(item, port);
  if (!local) return null;
  const scale = new Vector3(...item.scale);
  const [x, y, z] = item.rotation.map(MathUtils.degToRad);
  const rotation = new Euler(x, y, z);
  const mouth = new Vector3(...local).multiply(scale).applyEuler(rotation).add(new Vector3(...item.position));
  const axis = new Vector3(local[0], 0, local[2]);
  if (!axis.lengthSq()) axis.x = portDirection(port) === 'out' ? 1 : -1;
  axis.normalize().multiply(scale).applyEuler(rotation);
  // The 3Q port markers sit at the outer lip of a projecting socket.
  // Carry the tube through the socket to the tank wall.
  const tankSocket = item.kind === 'tank3q' || item.kind === 'ediTapWater';
  const stockWaterTank = isWaterTankKind(item.kind);
  const insertion = tankSocket ? 0.12 : stockWaterTank ? 0.106 : 0.045;
  return {
    mouth,
    seat: mouth.clone().addScaledVector(axis, -insertion),
    lead: mouth.clone().addScaledVector(axis, 0.18),
    radius: (stockWaterTank ? 0.0245 : 0.031) * Math.min(...item.scale.map(Math.abs)),
  };
}
export type PipeSocket = NonNullable<ReturnType<typeof pipeSocket>>;
export function worldPort(item: Equipment, port: Port) {
  return pipeSocket(item, port)?.mouth ?? null;
}
