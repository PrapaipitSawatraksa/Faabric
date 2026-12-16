// Interior profile of FAABRIC_Tank_3Q in GLB coordinates (radius, height in metres).
const heightScale = 0.9964527039548793;
export const tank3qInterior = [
  [0.718, 0.018], [0.747, 0.026], [0.765, 0.055], [0.765, 1.52],
  [0.760, 1.55], [0.738, 1.585], [0.705, 1.61], [0.620, 1.65],
  [0.470, 1.68], [0.250, 1.70], [0.198, 1.70], [0.198, 1.73],
].map(([radius, height]) => ({ radius, height: height * heightScale }));

function volumeBetween(height: number, bottomRadius: number, topRadius: number) {
  // The common π/3 factor cancels out when converting from a volume fraction.
  return height * (bottomRadius ** 2 + bottomRadius * topRadius + topRadius ** 2);
}

const volumeAtRing = [0];
for (let i = 1; i < tank3qInterior.length; i++) {
  const bottom = tank3qInterior[i - 1];
  const top = tank3qInterior[i];
  volumeAtRing.push(volumeAtRing[i - 1] + volumeBetween(top.height - bottom.height, bottom.radius, top.radius));
}

export function tank3qSurface(percent: number) {
  const target = Math.max(0, Math.min(100, percent)) / 100 * volumeAtRing.at(-1)!;
  const upperIndex = volumeAtRing.findIndex((volume, index) => index > 0 && volume >= target);
  const bottom = tank3qInterior[upperIndex - 1];
  const top = tank3qInterior[upperIndex];
  const span = top.height - bottom.height;
  const partial = target - volumeAtRing[upperIndex - 1];
  const sectionVolume = volumeAtRing[upperIndex] - volumeAtRing[upperIndex - 1];
  if (partial === 0) return bottom;
  if (partial >= sectionVolume) return top;

  let low = 0;
  let high = 1;
  for (let i = 0; i < 20; i++) {
    const portion = (low + high) / 2;
    const radius = bottom.radius + portion * (top.radius - bottom.radius);
    if (volumeBetween(portion * span, bottom.radius, radius) < partial) low = portion;
    else high = portion;
  }
  const portion = (low + high) / 2;
  return { height: bottom.height + portion * span, radius: bottom.radius + portion * (top.radius - bottom.radius) };
}
