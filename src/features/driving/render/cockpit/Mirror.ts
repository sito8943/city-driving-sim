import {
  Group,
  HalfFloatType,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  Vector3,
  WebGLRenderTarget,
  type Object3D,
  type Scene,
  type WebGLRenderer,
} from "three";

/** Pixels per meter of mirror */
const DENSITY = 2400;

type MirrorOptions = {
  width: number;
  height: number;
  /** Where the view starts, relative to the center of mass */
  from: Vector3;
  /** Direction of the view, relative to the car */
  towards: Vector3;
  /** Vertical opening (degrees) */
  opening: number;
};

/** Mirror glass facing +Z, showing what is behind the car */
export class Mirror {
  readonly root = new Group();
  readonly camera: PerspectiveCamera;
  private readonly target: WebGLRenderTarget;
  private readonly glass: MeshBasicMaterial;
  private readonly options: MirrorOptions;
  private readonly look = new Vector3();

  constructor(options: MirrorOptions) {
    const { width, height, opening } = options;
    this.options = options;
    this.camera = new PerspectiveCamera(opening, width / height, 0.3, 1600);
    this.target = new WebGLRenderTarget(
      Math.round(width * DENSITY),
      Math.round(height * DENSITY),
      // Bright sky needs the range: colors are only toned down on screen
      { type: HalfFloatType, samples: 4 },
    );
    const { texture } = this.target;
    // Left stays left in a mirror, unlike in a camera that looks back
    texture.wrapS = RepeatWrapping;
    texture.repeat.x = -1;
    texture.offset.x = 1;
    this.glass = new MeshBasicMaterial({
      map: texture,
      color: 0xd5dade,
      fog: false,
    });
    this.root.add(new Mesh(new PlaneGeometry(width, height), this.glass));
  }

  set enabled(enabled: boolean) {
    const map = enabled ? this.target.texture : null;
    if (this.glass.map === map) return;
    this.glass.map = map;
    this.glass.color.set(enabled ? 0xd5dade : 0x59636c);
    this.glass.needsUpdate = true;
  }

  /**
   * @param car - car model, already placed for this frame
   * @param distance - farther than this it shows nothing (m)
   */
  follow(car: Object3D, distance: number): void {
    const { from, towards } = this.options;
    const { camera } = this;
    camera.position.copy(from).applyQuaternion(car.quaternion);
    camera.position.add(car.position);
    camera.up.set(0, 1, 0).applyQuaternion(car.quaternion);
    this.look.copy(towards).applyQuaternion(car.quaternion);
    camera.lookAt(this.look.add(camera.position));
    if (camera.far === distance) return;
    camera.far = distance;
    camera.updateProjectionMatrix();
  }

  /**
   * Draws what is behind. The cockpit must be hidden while it runs
   * @param renderer - renderer to use
   * @param scene - whole scene
   */
  render(renderer: WebGLRenderer, scene: Scene): void {
    renderer.setRenderTarget(this.target);
    renderer.render(scene, this.camera);
    renderer.setRenderTarget(null);
  }

  dispose(): void {
    this.target.dispose();
  }
}
