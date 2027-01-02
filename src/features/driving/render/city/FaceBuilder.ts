import { BufferGeometry, Float32BufferAttribute } from "three";

type Corner = readonly [x: number, y: number, z: number];

/** Collects flat faces into one geometry, so a whole city is a few draws */
export class FaceBuilder {
  private readonly positions: number[] = [];
  private readonly uvs: number[] = [];

  /**
   * @param corners - counterclockwise seen from outside, bottom left first
   * @param across - picture repeats from the first corner to the second
   * @param up - picture repeats from the second corner to the third
   * @param start - place in the picture of the first corner, going up
   */
  add(
    [a, b, c, d]: readonly [Corner, Corner, Corner, Corner],
    across = 1,
    up = 1,
    start = 0,
  ): void {
    const end = start + up;
    this.positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    this.uvs.push(0, start, across, start, across, end);
    this.uvs.push(0, start, across, end, 0, end);
  }

  /** Flat rectangle on the ground, facing up */
  floor(
    x: number,
    z: number,
    sizeX: number,
    sizeZ: number,
    y: number,
    tile = 1,
  ): void {
    const [left, right] = [x - sizeX / 2, x + sizeX / 2];
    const [near, far] = [z + sizeZ / 2, z - sizeZ / 2];
    this.add(
      [
        [left, y, near],
        [right, y, near],
        [right, y, far],
        [left, y, far],
      ],
      sizeX / tile,
      sizeZ / tile,
    );
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(this.positions, 3),
    );
    geometry.setAttribute("uv", new Float32BufferAttribute(this.uvs, 2));
    geometry.computeVertexNormals();
    return geometry;
  }
}
