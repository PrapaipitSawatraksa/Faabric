import { Color, Mesh, type Material, type Object3D } from 'three';
import { findTank3qShell } from './tankShell';

export function editModelAppearance(object: Object3D) {
  const shell = findTank3qShell(object);
  const parts: { mesh: Mesh; original: Mesh['material']; copies: Material[] }[] = [];
  object.traverse(mesh => {
    if (!(mesh instanceof Mesh)) return;
    // Preserve the liquid, printed legends, and fittings on the known 3Q models.
    if (shell && mesh !== shell && !/^(Rib_|Shoulder_gusset|Lid_|Service_|Manway_)/i.test(mesh.name)) return;
    const original = mesh.material;
    const copies = (Array.isArray(original) ? original : [original]).map(material => material.clone());
    mesh.material = Array.isArray(original) ? copies : copies[0];
    parts.push({ mesh, original, copies });
  });
  return {
    update(color?: string, opacity?: number) {
      for (const { mesh, original, copies } of parts) {
        copies.forEach((material, index) => {
          const source = Array.isArray(original) ? original[index] : original;
          if ('color' in material && material.color instanceof Color && 'color' in source && source.color instanceof Color) {
            if (color) material.color.set(color);
            else material.color.copy(source.color);
          }
          if (shell && mesh !== shell) return;
          const nextOpacity = shell ? opacity ?? source.opacity : source.opacity * (opacity ?? 1);
          const transparent = shell && opacity !== undefined ? opacity < 1 : source.transparent || nextOpacity < source.opacity;
          material.opacity = nextOpacity;
          material.depthWrite = shell && opacity !== undefined ? !transparent
            : source.depthWrite && nextOpacity >= source.opacity;
          if (material.transparent !== transparent) {
            material.transparent = transparent;
            material.needsUpdate = true;
          }
        });
      }
    },
    dispose() {
      for (const { mesh, original, copies } of parts) {
        mesh.material = original;
        copies.forEach(material => material.dispose());
      }
    },
  };
}
