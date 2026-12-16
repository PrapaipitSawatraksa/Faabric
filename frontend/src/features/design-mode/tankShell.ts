import { Mesh, type Object3D } from 'three';

export const defaultTankTransparency = 57;

export function findTank3qShell(model: Object3D) {
  const shell = model.getObjectByName('Tank_3Q_shell');
  return shell instanceof Mesh ? shell : undefined;
}
