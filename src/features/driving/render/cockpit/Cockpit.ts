import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  type Camera,
  type Scene,
  type WebGLRenderer,
} from "three";

import { MASS_HEIGHT, type Vehicle } from "@/features/driving/sim";

import { BODY_SHIFT, createPaint, type CarModel } from "../car";
import {
  CLUSTER,
  DOOR_MIRROR,
  DRIVER_EYE,
  DRIVER_X,
  ROOM_MIRROR,
  STEERING_WHEEL,
} from "./constants";
import { InstrumentPanel } from "./InstrumentPanel";
import { Mirror } from "./Mirror";
import { createInterior, createSteeringWheel } from "./parts";
import type { DashboardReadings } from "./types";

/** What the driver sees: dashboard, steering wheel, mirrors and bonnet */
export class Cockpit {
  readonly root = new Group();
  private readonly panel = new InstrumentPanel();
  private readonly steeringWheel = createSteeringWheel();
  private readonly mirrors: Mirror[];
  private turn = 0;
  private mirrorsOn = true;

  constructor() {
    this.root.position.set(0, -MASS_HEIGHT, BODY_SHIFT);
    this.root.add(createInterior());
    this.addInstruments();
    this.mirrors = [this.createRoomMirror(), this.createDoorMirror()];
  }

  /**
   * @param vehicle - car state, for needles and steering wheel
   * @param readings - lights, gear and sign
   * @param mirrorsOn - draw the mirrors, which costs some speed
   */
  update(
    vehicle: Vehicle,
    readings: DashboardReadings,
    mirrorsOn: boolean,
  ): void {
    this.steeringWheel.rotation.z = vehicle.steerAngle * STEERING_WHEEL.ratio;
    this.panel.update(
      vehicle.powertrain.rpm,
      vehicle.forwardSpeed * 3.6,
      readings,
    );
    this.mirrorsOn = mirrorsOn;
    for (const mirror of this.mirrors) mirror.enabled = mirrorsOn;
  }

  /**
   * Chooses the mirror of this frame: one at a time, in turns
   * @param car - car model, already placed for this frame
   * @returns its camera, or undefined when mirrors are off
   */
  aimMirror(car: CarModel): Camera | undefined {
    if (!this.mirrorsOn) return undefined;
    this.turn = (this.turn + 1) % this.mirrors.length;
    const mirror = this.mirrors[this.turn];
    mirror.follow(car.root);
    return mirror.camera;
  }

  /**
   * Draws the mirror chosen for this frame. Call after the main picture, so the
   * shadows are already done
   */
  renderMirrors(renderer: WebGLRenderer, scene: Scene, car: CarModel): void {
    if (!this.mirrorsOn) return;
    const { autoUpdate } = renderer.shadowMap;
    renderer.shadowMap.autoUpdate = false;
    // Mirrors show the car from outside: its flank, and no dashboard
    this.root.visible = false;
    car.shellVisible = true;
    this.mirrors[this.turn].render(renderer, scene);
    car.shellVisible = false;
    this.root.visible = true;
    renderer.shadowMap.autoUpdate = autoUpdate;
  }

  dispose(): void {
    for (const mirror of this.mirrors) mirror.dispose();
  }

  private addInstruments(): void {
    // Turned around, because their faces look at the driver
    const cluster = new Group();
    cluster.position.set(DRIVER_X, CLUSTER.y, CLUSTER.z);
    cluster.rotation.set(-CLUSTER.tilt, Math.PI, 0, "YXZ");
    cluster.add(this.panel.root);

    const { y, z, tilt } = STEERING_WHEEL;
    const column = new Group();
    column.position.set(DRIVER_X, y, z);
    column.rotation.set(-tilt, Math.PI, 0, "YXZ");
    const cover = new Mesh(
      new CylinderGeometry(0.04, 0.055, 0.26, 20).rotateX(Math.PI / 2),
      new MeshStandardMaterial({ color: 0x1d2024, roughness: 0.85 }),
    );
    cover.position.z = -0.15;
    cover.receiveShadow = true;
    for (const part of this.steeringWheel.children) part.receiveShadow = true;
    column.add(cover, this.steeringWheel);
    this.root.add(cluster, column);
  }

  /** Turns a mirror half way between the driver and what it shows */
  private aim(mirror: Mirror, position: Vector3, behind: Vector3): void {
    const eye = DRIVER_EYE.clone().sub(this.root.position);
    const toEye = eye.sub(position).normalize();
    const facing = toEye.add(behind.clone().normalize()).add(position);
    mirror.root.position.copy(position);
    mirror.root.lookAt(facing);
    this.root.add(mirror.root);
  }

  private createRoomMirror(): Mirror {
    const { position, width, height } = ROOM_MIRROR;
    const towards = new Vector3(0, -0.06, -1);
    const mirror = new Mirror({
      width,
      height,
      from: new Vector3(0, 0.8, -2.4),
      towards,
      opening: 13,
    });
    const shell = new MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.6 });
    const frame = new Mesh(
      new BoxGeometry(width + 0.016, height + 0.016, 0.02),
      shell,
    );
    frame.position.z = -0.012;
    const stem = new Mesh(new CylinderGeometry(0.008, 0.008, 0.09, 10), shell);
    stem.position.set(0, 0.06, -0.02);
    mirror.root.add(frame, stem);
    this.aim(mirror, position, towards);
    return mirror;
  }

  private createDoorMirror(): Mirror {
    const { position, width, height } = DOOR_MIRROR;
    const towards = new Vector3(0.16, -0.06, -1);
    const mirror = new Mirror({
      width,
      height,
      from: new Vector3(position.x, position.y - MASS_HEIGHT, 0.3),
      towards,
      opening: 20,
    });
    const shell = new Mesh(
      new BoxGeometry(width + 0.03, height + 0.03, 0.07),
      createPaint(),
    );
    shell.position.z = -0.038;
    const edge = new Mesh(
      new BoxGeometry(width + 0.012, height + 0.012, 0.01),
      new MeshStandardMaterial({ color: 0x15171a, roughness: 0.7 }),
    );
    edge.position.z = -0.0055;
    mirror.root.add(shell, edge);
    this.aim(mirror, position, towards);
    return mirror;
  }
}
