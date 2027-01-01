import { BufferGeometry, Float32BufferAttribute } from "three";

import type { TrackSample } from "@/features/driving/sim";

/**
 * Flat strip that follows the track
 * @param samples - center line, in order
 * @param from - left edge, measured to the left of the center line (m)
 * @param to - right edge (m), smaller than `from`
 * @param y - height (m)
 * @param repeat - meters per texture repeat
 * @returns strip geometry facing up
 */
export const ribbon = (
  samples: readonly TrackSample[],
  from: number,
  to: number,
  y: number,
  repeat: number,
): BufferGeometry => {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  samples.forEach(({ point, left }, index) => {
    for (const offset of [from, to]) {
      positions.push(point.x + left.x * offset, y, point.z + left.z * offset);
      uvs.push(offset / repeat, index / repeat);
    }
    if (index === 0) return;
    const corner = index * 2;
    indices.push(corner - 2, corner - 1, corner);
    indices.push(corner - 1, corner + 1, corner);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
};

/**
 * Repeatable random numbers, so the scenery is the same on every visit
 * @param seed - any integer
 * @returns generator of numbers from 0 to 1
 */
export const seededRandom = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
};
