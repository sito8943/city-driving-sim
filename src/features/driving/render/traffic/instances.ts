import {
  DynamicDrawUsage,
  InstancedMesh,
  type BufferGeometry,
  type Material,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** One draw for many moving copies, wherever they are */
export const createInstances = (
  geometry: BufferGeometry,
  material: Material,
  count: number,
): InstancedMesh => {
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  // They are all over the city: the box of the first frame means nothing
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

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
