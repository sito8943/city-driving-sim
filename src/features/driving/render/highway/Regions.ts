import { Mesh, type Material } from "three";

import { FaceBuilder } from "../city/FaceBuilder";

/** Side of the squares that are drawn or left out together (m) */
const SIZE = 500;

/** Faces sorted by place: kilometers of road are never all in sight */
export class Regions {
  private readonly builders = new Map<string, FaceBuilder>();

  /** @returns where to add what stands at a place */
  at(x: number, z: number): FaceBuilder {
    const key = `${Math.floor(x / SIZE)},${Math.floor(z / SIZE)}`;
    const builder = this.builders.get(key) ?? new FaceBuilder();
    this.builders.set(key, builder);
    return builder;
  }

  build(material: Material, castShadow = false): Mesh[] {
    return [...this.builders.values()].map((builder) => {
      const mesh = new Mesh(builder.build(), material);
      mesh.receiveShadow = true;
      mesh.castShadow = castShadow;
      return mesh;
    });
  }
}
