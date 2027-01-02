import type { Area, Outline } from "./types";

export const shrink = (area: Area, by: number): Area => ({
  minX: area.minX + by,
  maxX: area.maxX - by,
  minZ: area.minZ + by,
  maxZ: area.maxZ - by,
});

export const inside = (
  { minX, maxX, minZ, maxZ }: Area,
  x: number,
  z: number,
): boolean => x >= minX && x <= maxX && z >= minZ && z <= maxZ;

/** @returns whether a point is inside an outline without dents */
export const insideOutline = (
  outline: Outline,
  x: number,
  z: number,
): boolean => {
  let sign = 0;
  return outline.every(([ax, az], index) => {
    const [bx, bz] = outline[(index + 1) % outline.length];
    const side = Math.sign((bx - ax) * (z - az) - (bz - az) * (x - ax));
    if (side === 0) return true;
    if (sign === 0) sign = side;
    return side === sign;
  });
};

/**
 * Outline of a rectangle
 * @param area - rectangle
 * @param radii - of its corners: +X +Z, -X +Z, -X -Z and +X -Z (m). 0 is a
 *   square corner
 * @param steps - segments per round corner
 * @returns [x, z] points in order
 */
export const roundedOutline = (
  { minX, maxX, minZ, maxZ }: Area,
  radii: readonly number[],
  steps = 6,
): Array<[number, number]> =>
  (
    [
      [maxX, maxZ, -1, -1],
      [minX, maxZ, 1, -1],
      [minX, minZ, 1, 1],
      [maxX, minZ, -1, 1],
    ] as const
  ).flatMap(([x, z, inX, inZ], corner) => {
    const radius = radii[corner];
    if (radius === 0) return [[x, z] as [number, number]];
    return Array.from({ length: steps + 1 }, (_, step): [number, number] => {
      const angle = ((corner + step / steps) * Math.PI) / 2;
      return [
        x + inX * radius + Math.cos(angle) * radius,
        z + inZ * radius + Math.sin(angle) * radius,
      ];
    });
  });
