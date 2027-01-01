import type RAPIER from "@dimforge/rapier3d-compat";
import { Quaternion, Vector3 } from "three";

import type { DrivingPlace } from "@/features/driving/sim/place";
import { CONE } from "@/features/driving/sim/track";
import { TurnSignals } from "@/features/driving/sim/turnSignals";
import {
  Vehicle,
  type CarSetup,
  type DriverInput,
} from "@/features/driving/sim/vehicle";

import { MAX_FRAME, STEP } from "./constants";
import type { TrackedPose } from "./types";

const createPose = (): TrackedPose => ({
  position: new Vector3(),
  rotation: new Quaternion(),
  lastPosition: new Vector3(),
  lastRotation: new Quaternion(),
  settled: false,
});

/** Remembers the last pose and reads the new one */
const follow = (pose: TrackedPose, body: RAPIER.RigidBody) => {
  const asleep = body.isSleeping();
  if (asleep && pose.settled) return;
  pose.lastPosition.copy(pose.position);
  pose.lastRotation.copy(pose.rotation);
  pose.position.copy(body.translation());
  pose.rotation.copy(body.rotation());
  if (asleep) {
    pose.lastPosition.copy(pose.position);
    pose.lastRotation.copy(pose.rotation);
  }
  pose.settled = asleep;
};

/** Place, cones and car in one physics world. No drawing, so tests can run it */
export class DrivingSim<P extends DrivingPlace = DrivingPlace> {
  readonly place: P;
  readonly vehicle: Vehicle;
  readonly signals = new TurnSignals();
  readonly carPose = createPose();
  readonly conePoses: TrackedPose[];
  /** Progress between the last two physics steps, 0 to 1 */
  blend = 0;

  private readonly world: RAPIER.World;
  private readonly coneBodies: RAPIER.RigidBody[];
  private pending = 0;

  /**
   * @param rapier - initialized Rapier module (`await RAPIER.init()` first)
   * @param setup - car setup
   * @param place - where to drive
   */
  constructor(rapier: typeof RAPIER, setup: CarSetup, place: P) {
    this.place = place;
    this.world = new rapier.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = STEP;
    this.buildGround(rapier);
    this.coneBodies = this.place.cones.map(() => this.createCone(rapier));
    this.conePoses = this.place.cones.map(createPose);
    this.vehicle = new Vehicle(
      rapier,
      this.world,
      this.place.surfaceAt,
      this.place.spawn,
    );
    this.vehicle.applySetup(setup);
    // Ray casts only see colliders after one world step
    this.world.step();
    this.reset();
  }

  /** Car back to the start and cones back in place */
  reset(): void {
    this.vehicle.reset(this.place.spawn);
    this.signals.off();
    this.coneBodies.forEach((body, index) => {
      body.setTranslation(this.place.cones[index], true);
      body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      body.sleep();
    });
    for (const pose of this.conePoses) pose.settled = false;
    this.pending = 0;
    // Twice, so nothing is drawn sliding from the old place
    this.trackPoses();
    this.trackPoses();
  }

  /**
   * Runs as many fixed steps as the frame needs
   * @param elapsed - frame time (s)
   * @param input - driver input
   */
  advance(elapsed: number, input: DriverInput): void {
    this.pending += Math.min(elapsed, MAX_FRAME);
    while (this.pending >= STEP) {
      this.step(input);
      this.pending -= STEP;
    }
    this.blend = this.pending / STEP;
  }

  /**
   * One fixed physics step
   * @param input - driver input
   */
  step(input: DriverInput): void {
    this.place.advance(STEP);
    this.vehicle.step(STEP, input);
    this.world.step();
    const { body, forwardSpeed, steerAngle } = this.vehicle;
    this.signals.advance(STEP, {
      yawRate: body.angvel().y,
      forwardSpeed,
      steerAngle,
    });
    this.trackPoses();
  }

  dispose(): void {
    this.world.free();
  }

  private trackPoses(): void {
    follow(this.carPose, this.vehicle.body);
    this.coneBodies.forEach((body, index) =>
      follow(this.conePoses[index], body),
    );
  }

  private buildGround(rapier: typeof RAPIER): void {
    this.world.createCollider(
      rapier.ColliderDesc.cuboid(600, 1, 600)
        .setTranslation(0, -1, 0)
        .setFriction(0.7),
    );
    for (const corners of this.place.hulls) {
      const hull = rapier.ColliderDesc.convexHull(corners);
      if (!hull) throw new Error("Hull corners are not a valid solid");
      this.world.createCollider(hull);
    }
    for (const solid of this.place.solids) {
      const [width, height, length] = solid.size;
      this.world.createCollider(
        rapier.ColliderDesc.cuboid(width / 2, height / 2, length / 2)
          .setTranslation(solid.x, solid.y, solid.z)
          .setRotation({
            x: 0,
            y: Math.sin(solid.yaw / 2),
            z: 0,
            w: Math.cos(solid.yaw / 2),
          })
          .setFriction(solid.friction)
          .setRestitution(solid.restitution),
      );
    }
  }

  private createCone(rapier: typeof RAPIER): RAPIER.RigidBody {
    const body = this.world.createRigidBody(
      rapier.RigidBodyDesc.dynamic()
        .setLinearDamping(0.3)
        .setAngularDamping(0.8),
    );
    this.world.createCollider(
      rapier.ColliderDesc.cylinder(CONE.height / 2, CONE.radius)
        .setMass(CONE.mass)
        .setFriction(0.8),
      body,
    );
    return body;
  }
}
