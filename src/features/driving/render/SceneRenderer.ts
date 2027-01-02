import {
  ACESFilmicToneMapping,
  PCFShadowMap,
  Scene,
  Vector3,
  WebGLRenderer,
  type Camera,
  type Group,
} from "three";

import {
  Beam,
  City,
  LAMP_HEIGHT,
  SurfaceKind,
  Track,
  type DrivingPlace,
  type DrivingSim,
  type Post,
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
import {
  BeamLight,
  Daylight,
  Halos,
  LAMP_COLOR,
  lampAt,
  nightOf,
  Rain,
  WorldLook,
} from "./weather";

/** The sun of the shadows is this far from the car (m) */
const SUN_DISTANCE = 90;

/** Largest side of the shadow picture, which every device can draw (pixels) */
const MAX_SHADOW_SIZE = 4096;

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

const createLampHalos = (lamps: readonly Post[]): Halos => {
  const halos = new Halos(lamps.length);
  const everywhere = new Vector3();
  for (const lamp of lamps) {
    const { x, z } = lampAt(lamp);
    halos.put(
      new Vector3(x, LAMP_HEIGHT - 0.1, z),
      everywhere,
      LAMP_COLOR,
      1.5,
    );
  }
  halos.show();
  return halos;
};

/** Draws the simulation. Reads it, never changes it */
export class SceneRenderer {
  readonly chaseCamera = new ChaseCamera();
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly daylight: Daylight;
  private readonly look: WorldLook;
  private readonly rain = new Rain();
  private readonly beam: BeamLight;
  private readonly lampHalos: Halos;
  private readonly car: CarModel;
  private readonly cockpit = new Cockpit();
  private readonly cones: Group[];
  private readonly scenery: ReturnType<typeof createScenery>;
  private readonly traffic: TrafficView | undefined;
  private readonly skidMarks = new SkidMarks();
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
    this.daylight = new Daylight(this.renderer, this.scene);
    this.setUpShadows();
    this.applyGraphics(STOCK_GRAPHICS);
    this.car = new CarModel(sim.vehicle.wheels);
    this.car.root.add(this.cockpit.root);
    this.beam = new BeamLight(this.car.root);
    this.cones = sim.conePoses.map(createCone);
    this.scenery = createScenery(sim.place);
    const lamps = sim.place instanceof City ? sim.place.lamps : [];
    this.look = new WorldLook(lamps);
    this.lampHalos = createLampHalos(lamps);
    this.traffic = sim.traffic && new TrafficView(sim.traffic, this.look);
    if (this.traffic) this.scene.add(this.traffic.root);
    this.scene.add(
      this.scenery.root,
      this.car.root,
      ...this.cones,
      this.skidMarks.mesh,
      this.lampHalos,
      this.rain,
    );
    this.look.apply(this.cockpit.root, true);
    this.look.apply(this.scene);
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
    const { vehicle, place, blend, weather, headlights } = sim;
    const { daylight, graphics } = this;
    if (fullSpeed && this.resolution.measure(elapsed)) this.applySize();
    this.scenery.update?.();
    this.car.update(sim.carPose, blend, vehicle.wheels, {
      braking,
      reversing: vehicle.powertrain.gear < 0,
      signals: sim.signals.lit,
      lamps: headlights.beam !== Beam.Off,
    });
    this.beam.show(headlights.beam, graphics.headlights);
    this.cones.forEach((cone, index) => {
      const pose = sim.conePoses[index];
      cone.position.lerpVectors(pose.lastPosition, pose.position, blend);
      cone.quaternion.slerpQuaternions(pose.lastRotation, pose.rotation, blend);
    });
    this.skidMarks.update(
      vehicle.wheels,
      // Water keeps the rubber off the road
      (x, z) =>
        weather.water < 0.5 && place.surfaceAt(x, z) !== SurfaceKind.Grass,
    );
    // The shadow area travels with the car, so it can stay sharp
    daylight.update(weather, graphics);
    this.renderer.toneMappingExposure = daylight.exposure;
    daylight.sun.target.position.copy(this.car.root.position);
    daylight.sun.position
      .copy(this.car.root.position)
      .addScaledVector(daylight.toSun, SUN_DISTANCE);
    this.chaseCamera.update(this.car.root, vehicle.forwardSpeed, elapsed);
    // Nobody ever gets closer to the horizon
    const { inside, camera } = this.chaseCamera;
    daylight.dome.position.copy(camera.position);
    const night = nightOf(weather);
    this.look.update(weather.water, night, graphics.streetLamps);
    this.lampHalos.shine(night, daylight.fog);
    this.rain.update(
      weather.air.rain,
      graphics.rainDrops,
      camera.position,
      inside,
      daylight.air,
      elapsed,
    );
    this.car.shellVisible = !inside;
    this.cockpit.root.visible = inside;
    if (inside) {
      this.cockpit.update(vehicle, readings, mirrors, elapsed);
      this.cockpit.windscreen.update(weather.air.rain, daylight.air, elapsed);
    }
    this.hideUnseen(sim, elapsed);
    this.renderer.render(this.scene, this.chaseCamera.camera);
    if (inside) this.cockpit.renderMirrors(this.renderer, this.scene, this.car);
  }

  dispose(): void {
    disposeTree(this.scene);
    this.cockpit.dispose();
    this.daylight.dispose();
    this.look.dispose();
    this.renderer.dispose();
  }

  /** Call with cameras and sun in place: only what they see is drawn */
  private hideUnseen(sim: DrivingSim, elapsed: number): void {
    const { graphics, visibility, cockpit, chaseCamera, car } = this;
    const cameras: Camera[] = [chaseCamera.camera];
    if (chaseCamera.inside)
      cameras.push(...cockpit.aimMirrors(car, graphics.mirrorDistance));
    visibility.update(cameras, this.daylight.sun);
    for (const things of this.repeated)
      things.cull(visibility, graphics.detailDistance);
    this.traffic?.update(sim, elapsed, visibility, graphics);
    this.traffic?.shine(sim.weather, this.daylight.fog);
  }

  private applySize(): void {
    this.renderer.setPixelRatio(this.resolution.ratio);
    this.renderer.setSize(this.size.width, this.size.height, false);
  }

  private applyGraphics(graphics: Readonly<GraphicsOptions>): void {
    this.graphics = graphics;
    this.resolution.configure(graphics);
    this.applySize();
    this.fitShadows(graphics);
  }

  private fitShadows(graphics: GraphicsOptions): void {
    const { shadow } = this.daylight.sun;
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

  private setUpShadows(): void {
    const { sun } = this.daylight;
    sun.castShadow = true;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 200;
    sun.shadow.normalBias = 0.03;
  }
}
