import {
  DataTexture,
  LinearFilter,
  RedFormat,
  UnsignedByteType,
  Vector4,
} from "three";

import type { Post } from "@/features/driving/sim";

/** Pixels per side. A town of 400 m has more than one per meter */
const SIZE = 512;

/** From the post to what shines, over the road (m) */
export const LAMP_REACH = 1.7;

/** Light on the ground is half as strong this far from the lamp (m) */
const HALF = 6.5;
/** Nothing is lit beyond (m) */
const EDGE = 26;

/** Middle of the light of a lamp */
export const lampAt = ({ x, z, yaw }: Post) => ({
  x: x + Math.sin(yaw) * LAMP_REACH,
  z: z + Math.cos(yaw) * LAMP_REACH,
});

/**
 * Light of every lamp, seen from above. One picture costs the same for one
 * lamp as for a thousand
 * @param lamps - they never move
 * @returns the picture, and where it goes: [west, north, 1 / width, 1 / depth]
 */
export const createLampMap = (
  lamps: readonly Post[],
): { texture: DataTexture; area: Vector4 } => {
  const light = new Float32Array(SIZE * SIZE);
  const area = new Vector4(0, 0, 0, 0);
  const places = lamps.map(lampAt);
  if (places.length > 0) {
    const edges = (values: number[]) =>
      [Math.min(...values) - EDGE, Math.max(...values) + EDGE] as const;
    const [minX, maxX] = edges(places.map(({ x }) => x));
    const [minZ, maxZ] = edges(places.map(({ z }) => z));
    area.set(minX, minZ, 1 / (maxX - minX), 1 / (maxZ - minZ));
    const [stepX, stepZ] = [(maxX - minX) / SIZE, (maxZ - minZ) / SIZE];
    for (const { x, z } of places) {
      const [fromX, toX] = [x - EDGE, x + EDGE].map((edge) =>
        Math.round((edge - minX) / stepX),
      );
      const [fromZ, toZ] = [z - EDGE, z + EDGE].map((edge) =>
        Math.round((edge - minZ) / stepZ),
      );
      for (let row = Math.max(0, fromZ); row < Math.min(SIZE, toZ); row += 1)
        for (
          let column = Math.max(0, fromX);
          column < Math.min(SIZE, toX);
          column += 1
        ) {
          const away = Math.hypot(
            minX + (column + 0.5) * stepX - x,
            minZ + (row + 0.5) * stepZ - z,
          );
          if (away >= EDGE) continue;
          const falloff = 1 / (1 + (away / HALF) ** 2) ** 1.5;
          light[row * SIZE + column] += falloff * (1 - (away / EDGE) ** 2);
        }
    }
  }
  const texture = new DataTexture(
    Uint8Array.from(light, (value) => Math.min(255, value * 200)),
    SIZE,
    SIZE,
    RedFormat,
    UnsignedByteType,
  );
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return { texture, area };
};
