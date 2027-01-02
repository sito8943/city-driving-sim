import {
  CubeCamera,
  HalfFloatType,
  PMREMGenerator,
  Scene,
  WebGLCubeRenderTarget,
  type Object3D,
  type Texture,
  type WebGLRenderer,
} from "three";

/** Smaller ones are made bigger by the generator (pixels) */
const SIZE = 256;

/**
 * The sky as a light, and as a reflection in the car paint. Both halves of the
 * work take long, so each one has its own frame
 */
export class SkyReflection {
  private readonly renderer: WebGLRenderer;
  private readonly generator: PMREMGenerator;
  private readonly stage = new Scene();
  private readonly picture = new WebGLCubeRenderTarget(SIZE, {
    type: HalfFloatType,
  });
  private readonly camera = new CubeCamera(1, 2000, this.picture);
  private target: WebGLCubeRenderTarget | undefined;
  private waiting = false;

  constructor(renderer: WebGLRenderer) {
    this.renderer = renderer;
    this.generator = new PMREMGenerator(renderer);
  }

  /** Undefined until the first picture */
  get texture(): Texture | undefined {
    return this.target?.texture;
  }

  /**
   * First half: takes a picture all around
   * @param parts - of the sky. They go back to where they were
   */
  take(parts: readonly Object3D[]): void {
    const homes = parts.map(({ parent }) => parent);
    this.stage.add(...parts);
    this.camera.update(this.renderer, this.stage);
    parts.forEach((part, index) => homes[index]?.add(part));
    this.waiting = true;
    // Without any yet, everything would be dark for a frame
    if (!this.target) this.finish();
  }

  /** Second half: makes it soft for rough things. Nothing if there is no new picture */
  finish(): void {
    if (!this.waiting) return;
    this.waiting = false;
    this.target = this.generator.fromCubemap(this.picture.texture, this.target);
  }

  dispose(): void {
    this.target?.dispose();
    this.picture.dispose();
    this.generator.dispose();
  }
}
