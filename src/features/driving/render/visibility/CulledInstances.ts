import {
  DynamicDrawUsage,
  InstancedMesh,
  type BufferAttribute,
  type BufferGeometry,
  type Material,
} from "three";

const upload = (attribute: BufferAttribute, count: number): void => {
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, count * attribute.itemSize);
  attribute.needsUpdate = true;
};

/**
 * Many copies in one draw, but only those that can be seen. Whoever fills it
 * writes the copies that cast a shadow first, then the rest of the picture.
 */
export class CulledInstances extends InstancedMesh {
  private shadows = 0;
  private shown = 0;

  constructor(geometry: BufferGeometry, material: Material, capacity: number) {
    super(geometry, material, capacity);
    this.instanceMatrix.setUsage(DynamicDrawUsage);
    // The copies are chosen one by one: a box around them all means nothing
    this.frustumCulled = false;
    this.castShadow = true;
    this.receiveShadow = true;
  }

  /**
   * @param shown - copies written this frame
   * @param shadows - how many of them, from the first, cast a shadow
   */
  show(shown: number, shadows: number): void {
    this.shown = shown;
    this.shadows = shadows;
    this.visible = shown > 0;
    if (!this.visible) return;
    upload(this.instanceMatrix, shown);
    if (this.instanceColor) upload(this.instanceColor, shown);
  }

  override onBeforeShadow = (): void => {
    this.count = this.shadows;
  };

  override onBeforeRender = (): void => {
    this.count = this.shown;
  };
}
