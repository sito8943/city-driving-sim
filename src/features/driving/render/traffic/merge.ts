import type { BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * @param geometries - any mix of shapes. Only positions and normals are kept
 * @returns one shape
 */
export const merge = (
  geometries: readonly BufferGeometry[],
): BufferGeometry => {
  const plain = geometries.map((geometry) => {
    const copy = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(copy.attributes))
      if (name !== "position" && name !== "normal") copy.deleteAttribute(name);
    copy.clearGroups();
    return copy;
  });
  return mergeGeometries(plain);
};
