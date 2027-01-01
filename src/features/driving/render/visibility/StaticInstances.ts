import {
  Color,
  Matrix4,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three";

import { DETAIL_LAYER } from "./constants";
import { CulledInstances } from "./CulledInstances";
import { sortVisible } from "./sortVisible";
import type { Visibility } from "./Visibility";

type Options = {
  /** Too small to matter from far away */
  small?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
  colors?: readonly Color[];
};

/** Things that never move, in many places. Call `cull` every frame */
export class StaticInstances extends CulledInstances {
  private readonly places: readonly Matrix4[];
  private readonly colors: readonly Color[] | undefined;
  private readonly centers: Vector3[];
  private readonly radii: number[];
  private readonly small: boolean;
  private drawn: readonly number[] = [];
  private repaint = true;

  constructor(
    geometry: BufferGeometry,
    material: Material,
    places: readonly Matrix4[],
    {
      small = false,
      castShadow = true,
      receiveShadow = true,
      colors,
    }: Options = {},
  ) {
    super(geometry, material, places.length);
    this.castShadow = castShadow;
    this.receiveShadow = receiveShadow;
    this.places = places;
    this.colors = colors;
    this.small = small;
    if (small) this.layers.set(DETAIL_LAYER);
    geometry.computeBoundingSphere();
    const sphere = geometry.boundingSphere;
    if (!sphere) throw new Error("A shape without size cannot be placed");
    this.centers = places.map((place) =>
      sphere.center.clone().applyMatrix4(place),
    );
    this.radii = places.map(
      (place) => sphere.radius * place.getMaxScaleOnAxis(),
    );
    // Before the first draw, or its shader would not know about colors
    colors?.forEach((color, index) => this.setColorAt(index, color));
  }

  /** Call after changing the colors it was made with */
  refreshColors(): void {
    this.repaint = true;
  }

  /**
   * @param visibility - what this frame can show
   * @param detailDistance - farther than this, small things are not drawn (m)
   */
  cull(visibility: Visibility, detailDistance: number): void {
    const { items, shadows } = sortVisible(
      this.places.length,
      visibility,
      (index) => this.centers[index],
      (index) => this.radii[index],
      this.small ? detailDistance : Infinity,
      this.castShadow,
    );
    const same =
      !this.repaint &&
      items.length === this.drawn.length &&
      items.every((item, slot) => item === this.drawn[slot]);
    if (same) return;
    this.repaint = false;
    this.drawn = items;
    items.forEach((item, slot) => {
      this.setMatrixAt(slot, this.places[item]);
      if (this.colors) this.setColorAt(slot, this.colors[item]);
    });
    this.show(items.length, shadows);
  }
}
