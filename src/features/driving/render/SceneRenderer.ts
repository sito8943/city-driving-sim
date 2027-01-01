import {
  ACESFilmicToneMapping,
  DirectionalLight,
  Fog,
  HemisphereLight,
  MathUtils,
  PCFShadowMap,
  PMREMGenerator,
  Scene,
  Vector3,
  WebGLRenderer,
  type Camera,
  type Group,
  type WebGLRenderTarget,
} from "three";
import { Sky } from "three/examples/jsm/objects/Sky.js";

import {
  City,
  SurfaceKind,
  Track,
  type DrivingPlace,
  type DrivingSim,
} from "@/features/driving/sim";

import { CarModel } from "./car";
import { ChaseCamera } from "./chaseCamera";
import { createCity } from "./city";
import { Cockpit, type DashboardReadings } from "./cockpit";
import { disposeTree } from "./disposeTree";
import {
  STOCK_GRAPHICS,
  type CameraOptions,
  type GraphicsOptions,
} from "./options";
import { Resolution } from "./resolution";
import { createCone, createEnvironment } from "./scene";
import { SkidMarks } from "./skidMarks";
import { TrafficView } from "./traffic";
import { StaticInstances, Visibility } from "./visibility";

/** The sun of the shadows is this far from the car (m) */
const SUN_DISTANCE = 90;

/** Largest side of the shadow picture, which every device can draw (pixels) */
const MAX_SHADOW_SIZE = 4096;

/** After everything solid: most of it is hidden, and it is slow to draw */
const SKY_ORDER = 2;

type Frame = {
  /** Brake lights on */
  braking: boolean;
  /** Frame time (s) */
  elapsed: number;
  /** Frames come as fast as they can, so their speed means something */
  fullSpeed: boolean;
  readings: DashboardReadings;
  /** Live mirrors in the cockpit view */
  mirrors: boolean;
};

export type ViewOptions = {
  graphics: Readonly<GraphicsOptions>;
  camera: Readonly<CameraOptions>;
};

/** Scenery of a place, and what it must do every frame */
const createScenery = (
  place: DrivingPlace,
): { root: Group; update?: () => void } => {
  if (place instanceof City) return createCity(place);
  if (place instanceof Track) return { root: createEnvironment(place) };
  throw new Error(`Nothing draws the place "${place.id}"`);
};

/** Draws the simulation. Reads it, never changes it */
export class SceneRenderer {
  readonly chaseCamera = new ChaseCamera();
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly sun = new DirectionalLight(0xfff1dc);
  private readonly skyLight = new HemisphereLight(0xcfe2f5, 0x5d6b45);
  private readonly fog = new Fog(0xb9cbdc);
  /** Direction of the sun, seen from anywhere */
  private readonly toSun = new Vector3();
  private readonly car: CarModel;
  private readonly cockpit = new Cockpit();
  private readonly cones: Group[];
  private readonly scenery: ReturnType<typeof createScenery>;
  private readonly traffic: TrafficView | undefined;
  private readonly skidMarks = new SkidMarks();
  private readonly sky = new Sky();
  /** The sky as a light, and as a reflection in the car paint */
  private reflections: WebGLRenderTarget | undefined;
  private readonly visibility = new Visibility();
  /** Things that are drawn only where somebody can see them */
  private readonly repeated: StaticInstances[] = [];
  private readonly resolution = new Resolution(
    STOCK_GRAPHICS,
    window.devicePixelRatio,
  );
  private readonly inCity: boolean;
  private graphics: Readonly<GraphicsOptions> = STOCK_GRAPHICS;
  private size = { width: 1, height: 1 };

  /**
   * @param canvas - target canvas
   * @param sim - simulation to draw
   * @throws when the browser has no WebGL
   */
  constructor(canvas: HTMLCanvasElement, sim: DrivingSim) {
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.toneMapping = ACESFilmicToneMapping;

    this.inCity = sim.place instanceof City;
    this.addSkyAndLights();
    this.applyGraphics(STOCK_GRAPHICS);
    this.car = new CarModel(sim.vehicle.wheels);
    this.car.root.add(this.cockpit.root);
    this.cones = sim.conePoses.map(createCone);
    this.scenery = createScenery(sim.place);
    this.traffic = sim.traffic && new TrafficView(sim.traffic);
    if (this.traffic) this.scene.add(this.traffic.root);
    this.scene.add(
      this.scenery.root,
      this.car.root,
      ...this.cones,
      this.skidMarks.mesh,
    );
    this.scenery.root.traverse((part) => {
      if (part instanceof StaticInstances) this.repeated.push(part);
    });
  }

  /** @param options - how things look from now on */
  configure({ graphics, camera }: ViewOptions): void {
    this.chaseCamera.options = camera;
    // The sharpness starts again, so only when something is different
    if (JSON.stringify(graphics) !== JSON.stringify(this.graphics))
      this.applyGraphics(graphics);
  }

  resize(width: number, height: number): void {
    this.size = { width, height };
    this.applySize();
    this.chaseCamera.camera.aspect = width / Math.max(1, height);
    this.chaseCamera.camera.updateProjectionMatrix();
  }

  /** Forget marks and camera lag after the car is moved */
  reset(): void {
    this.skidMarks.clear();
    this.chaseCamera.jump();
  }

  /**
   * @param sim - simulation to draw
   * @param frame - what the simulation does not know
   */
  render(
    sim: DrivingSim,
    { braking, elapsed, fullSpeed, readings, mirrors }: Frame,
  ): void {
    const { vehicle, place, blend } = sim;
    if (fullSpeed && this.resolution.measure(elapsed)) this.applySize();
    this.scenery.update?.();
    this.car.update(sim.carPose, blend, vehicle.wheels, {
      braking,
      reversing: vehicle.powertrain.gear < 0,
      signals: sim.signals.lit,
    });
    this.cones.forEach((cone, index) => {
      const pose = sim.conePoses[index];
      cone.position.lerpVectors(pose.lastPosition, pose.position, blend);
      cone.quaternion.slerpQuaternions(pose.lastRotation, pose.rotation, blend);
    });
    this.skidMarks.update(
      vehicle.wheels,
      (x, z) => place.surfaceAt(x, z) !== SurfaceKind.Grass,
    );
    // The shadow area travels with the car, so it can stay sharp
    this.sun.target.position.copy(this.car.root.position);
    this.sun.position
      .copy(this.car.root.position)
      .addScaledVector(this.toSun, SUN_DISTANCE);
    this.chaseCamera.update(this.car.root, vehicle.forwardSpeed, elapsed);
    // Nobody ever gets closer to the horizon
    this.sky.position.copy(this.chaseCamera.camera.position);
    const { inside } = this.chaseCamera;
    this.car.shellVisible = !inside;
    this.cockpit.root.visible = inside;
    if (inside) this.cockpit.update(vehicle, readings, mirrors);
    this.hideUnseen(sim, elapsed);
    this.renderer.render(this.scene, this.chaseCamera.camera);
    if (inside) this.cockpit.renderMirrors(this.renderer, this.scene, this.car);
  }

  dispose(): void {
    disposeTree(this.scene);
    this.cockpit.dispose();
    this.reflections?.dispose();
    this.sun.dispose();
    this.renderer.dispose();
  }

  /** Call with cameras and sun in place: only what they see is drawn */
  private hideUnseen(sim: DrivingSim, elapsed: number): void {
    const { graphics, visibility, cockpit, chaseCamera, car } = this;
    const cameras: Camera[] = [chaseCamera.camera];
    const mirror = chaseCamera.inside ? cockpit.aimMirror(car) : undefined;
    if (mirror) cameras.push(mirror);
    visibility.update(cameras, this.sun);
    for (const things of this.repeated)
      things.cull(visibility, graphics.detailDistance);
    this.traffic?.update(sim, elapsed, visibility, graphics);
  }

  private applySize(): void {
    this.renderer.setPixelRatio(this.resolution.ratio);
    this.renderer.setSize(this.size.width, this.size.height, false);
  }

  private applyGraphics(graphics: Readonly<GraphicsOptions>): void {
    this.graphics = graphics;
    this.resolution.configure(graphics);
    this.applySize();
    this.renderer.toneMappingExposure = graphics.exposure;
    this.fog.near = graphics.fogStart;
    this.fog.far = Math.max(graphics.fogStart + 1, graphics.fogEnd);
    this.sun.intensity = graphics.sunLight;
    this.skyLight.intensity = graphics.skyLight;
    this.placeSun(graphics);
    this.fitShadows(graphics);
  }

  private placeSun({ sunHeight, sunDirection }: GraphicsOptions): void {
    const before = this.toSun.clone();
    this.toSun.setFromSphericalCoords(
      1,
      MathUtils.degToRad(90 - sunHeight),
      MathUtils.degToRad(sunDirection),
    );
    if (this.toSun.equals(before)) return;
    this.sky.material.uniforms.sunPosition.value.copy(this.toSun);
    // The same sky lights the scene and shows up in the car paint
    const generator = new PMREMGenerator(this.renderer);
    const skyScene = new Scene();
    skyScene.add(this.sky);
    this.reflections?.dispose();
    this.reflections = generator.fromScene(skyScene, 0, 1, 2000);
    generator.dispose();
    this.scene.environment = this.reflections.texture;
    this.scene.add(this.sky);
  }

  private fitShadows(graphics: GraphicsOptions): void {
    const { shadow } = this.sun;
    const reach = this.inCity ? graphics.cityShadows : graphics.trackShadows;
    shadow.camera.left = -reach;
    shadow.camera.right = reach;
    shadow.camera.top = reach;
    shadow.camera.bottom = -reach;
    shadow.camera.updateProjectionMatrix();
    const size = Math.min(
      MAX_SHADOW_SIZE,
      Math.round(reach * 2 * graphics.shadowDetail),
    );
    if (shadow.mapSize.x === size) return;
    shadow.mapSize.setScalar(size);
    // Made again with the new size on the next frame
    shadow.map?.dispose();
    shadow.map = null;
  }

  private addSkyAndLights(): void {
    const { sky, sun } = this;
    sky.scale.setScalar(1400);
    sky.renderOrder = SKY_ORDER;
    const { uniforms } = sky.material;
    uniforms.rayleigh.value = 1.1;
    uniforms.mieCoefficient.value = 0.008;
    uniforms.mieDirectionalG.value = 0.8;
    this.scene.environmentIntensity = 0.16;
    this.scene.fog = this.fog;
    sun.castShadow = true;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 200;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target, this.skyLight);
  }
}
