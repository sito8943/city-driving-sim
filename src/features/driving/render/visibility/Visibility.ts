import {
  Frustum,
  Matrix4,
  Sphere,
  Vector3,
  type Camera,
  type DirectionalLight,
} from "three";

/** What this frame can show: the picture, the mirrors and the shadows */
export class Visibility {
  private readonly views: Frustum[] = [];
  private readonly eye = new Vector3();
  private readonly matrix = new Matrix4();
  private readonly sphere = new Sphere();
  private shadows = new Frustum();
  private active = 0;

  /**
   * Call once per frame, when cameras and sun are in place
   * @param cameras - everything drawn this frame. The first one is the eye
   * @param sun - light whose shadows are drawn
   */
  update(cameras: readonly Camera[], sun: DirectionalLight): void {
    this.active = cameras.length;
    cameras.forEach((camera, index) => {
      camera.updateMatrixWorld();
      this.matrix.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      );
      this.views[index] ??= new Frustum();
      this.views[index].setFromProjectionMatrix(this.matrix);
    });
    this.eye.setFromMatrixPosition(cameras[0].matrixWorld);
    sun.updateMatrixWorld();
    sun.target.updateMatrixWorld();
    sun.shadow.updateMatrices(sun);
    this.shadows = sun.shadow.getFrustum();
  }

  /**
   * @param center - middle of the thing
   * @param radius - of a sphere around it (m)
   * @param distance - farther than this it is too small to matter (m)
   * @returns whether a camera can see it
   */
  sees(center: Vector3, radius: number, distance: number): boolean {
    if (this.eye.distanceToSquared(center) > distance ** 2) return false;
    this.sphere.set(center, radius);
    for (let index = 0; index < this.active; index += 1)
      if (this.views[index].intersectsSphere(this.sphere)) return true;
    return false;
  }

  /** @returns whether its shadow can be seen, even if it is out of the picture */
  castsShadow(center: Vector3, radius: number): boolean {
    return this.shadows.intersectsSphere(this.sphere.set(center, radius));
  }
}
