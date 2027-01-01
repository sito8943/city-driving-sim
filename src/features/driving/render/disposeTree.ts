import { InstancedMesh, Mesh, Texture, type Object3D } from "three";

/** Frees the graphics memory of everything inside. Nobody does it for us */
export const disposeTree = (root: Object3D): void =>
  root.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    part.geometry.dispose();
    for (const material of [part.material].flat()) {
      for (const value of Object.values(material))
        if (value instanceof Texture) value.dispose();
      material.dispose();
    }
    if (part instanceof InstancedMesh) part.dispose();
  });
