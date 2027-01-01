import {
  ACESFilmicToneMapping,
  DirectionalLight,
  Fog,
  HemisphereLight,
  InstancedMesh,
  MathUtils,
  Mesh,
  PCFShadowMap,
  PMREMGenerator,
  Scene,
  Texture,
  Vector3,
  WebGLRenderer,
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
import { createCone, createEnvironment } from "./scene";
import { SkidMarks } from "./skidMarks";
import { TrafficView } from "./traffic";

const SUN = new Vector3().setFromSphericalCoords(
  1,
  MathUtils.degToRad(33),
  MathUtils.degToRad(-125),
);

type Frame = {
  /** Brake lights on */
  braking: boolean;
  /** Frame time (s) */
  elapsed: number;
  readings: DashboardReadings;
  /** Live mirrors in the cockpit view */
  mirrors: boolean;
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
  private readonly sun = new DirectionalLight(0xfff1dc, 3.1);
  private readonly car: CarModel;
  private readonly cockpit = new Cockpit();
  private readonly cones: Group[];
  private readonly scenery: ReturnType<typeof createScenery>;
  private readonly traffic: TrafficView | undefined;
  private readonly skidMarks = new SkidMarks();
  private readonly sky: WebGLRenderTarget;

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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.6;

    this.sky = this.createSky();
    this.createLights(sim.place instanceof City ? 76 : 38);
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
  }

  resize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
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
    { braking, elapsed, readings, mirrors }: Frame,
  ): void {
    const { vehicle, place, blend } = sim;
    this.scenery.update?.();
    this.traffic?.update(sim, elapsed);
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
      (x, z) => place.surfaceAt(x, z).kind !== SurfaceKind.Grass,
    );
    // The shadow area travels with the car, so it can stay sharp
    this.sun.target.position.copy(this.car.root.position);
    this.sun.position.copy(this.car.root.position).addScaledVector(SUN, 90);
    this.chaseCamera.update(this.car.root, vehicle.forwardSpeed, elapsed);
    const { inside } = this.chaseCamera;
    this.car.shellVisible = !inside;
    this.cockpit.root.visible = inside;
    if (inside) this.cockpit.update(vehicle, readings, mirrors);
    this.renderer.render(this.scene, this.chaseCamera.camera);
    if (inside) this.cockpit.renderMirrors(this.renderer, this.scene, this.car);
  }

  dispose(): void {
    this.scene.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      part.geometry.dispose();
      for (const material of [part.material].flat()) {
        for (const value of Object.values(material))
          if (value instanceof Texture) value.dispose();
        material.dispose();
      }
      if (part instanceof InstancedMesh) part.dispose();
    });
    this.cockpit.dispose();
    this.sky.dispose();
    this.sun.dispose();
    this.renderer.dispose();
  }

  private createSky(): WebGLRenderTarget {
    const sky = new Sky();
    sky.scale.setScalar(1400);
    const { uniforms } = sky.material;
    uniforms.rayleigh.value = 1.1;
    uniforms.mieCoefficient.value = 0.008;
    uniforms.mieDirectionalG.value = 0.8;
    uniforms.sunPosition.value.copy(SUN);

    // The same sky lights the scene and shows up in the car paint
    const generator = new PMREMGenerator(this.renderer);
    const skyScene = new Scene();
    skyScene.add(sky);
    const target = generator.fromScene(skyScene, 0, 1, 2000);
    generator.dispose();
    this.scene.environment = target.texture;
    this.scene.environmentIntensity = 0.16;
    this.scene.fog = new Fog(0xb9cbdc, 180, 900);
    this.scene.add(sky);
    return target;
  }

  /** @param reach - shadows are drawn this far around the car (m) */
  private createLights(reach: number): void {
    const { shadow } = this.sun;
    // Same sharpness at any reach
    shadow.mapSize.setScalar(reach > 40 ? 4096 : 2048);
    shadow.camera.left = -reach;
    shadow.camera.right = reach;
    shadow.camera.top = reach;
    shadow.camera.bottom = -reach;
    shadow.camera.near = 10;
    shadow.camera.far = 200;
    shadow.normalBias = 0.03;
    this.sun.castShadow = true;
    this.scene.add(
      this.sun,
      this.sun.target,
      new HemisphereLight(0xcfe2f5, 0x5d6b45, 0.9),
    );
  }
}
