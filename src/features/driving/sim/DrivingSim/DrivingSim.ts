import type RAPIER from "@dimforge/rapier3d-compat";
import { Quaternion, Vector3 } from "three";

import {
  BARRIER_SIZE,
  CONE,
  RAMPS,
  rampProfile,
  Track,
} from "@/features/driving/sim/track";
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

/** Track, cones and car in one physics world. No drawing, so tests can run it */
export class DrivingSim {
  readonly track = new Track();
  readonly vehicle: Vehicle;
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
   */
  constructor(rapier: typeof RAPIER, setup: CarSetup) {
    this.world = new rapier.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = STEP;
    this.buildGround(rapier);
    this.coneBodies = this.track.cones.map(() => this.createCone(rapier));
    this.conePoses = this.track.cones.map(createPose);
    this.vehicle = new Vehicle(
      rapier,
      this.world,
      this.track.surfaceAt,
      this.track.spawn,
    );
    this.vehicle.applySetup(setup);
    // Ray casts only see colliders after one world step
    this.world.step();
    this.reset();
  }

  /** Car back to the start and cones back in place */
  reset(): void {
    this.vehicle.reset(this.track.spawn);
    this.coneBodies.forEach((body, index) => {
      body.setTranslation(this.track.cones[index], true);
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
    this.vehicle.step(STEP, input);
    this.world.step();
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
    for (const ramp of RAMPS) {
      const points = rampProfile(ramp).flatMap(([z, y]) => [
        -ramp.width / 2,
        y,
        z,
        ramp.width / 2,
        y,
        z,
      ]);
      const hull = rapier.ColliderDesc.convexHull(new Float32Array(points));
      if (!hull) throw new Error("Ramp outline is not a valid solid");
      this.world.createCollider(hull.setTranslation(ramp.x, 0, ramp.z));
    }
    for (const { x, z, yaw } of this.track.barriers) {
      this.world.createCollider(
        rapier.ColliderDesc.cuboid(
          BARRIER_SIZE.width / 2,
          BARRIER_SIZE.height / 2,
          BARRIER_SIZE.length / 2,
        )
          .setTranslation(x, BARRIER_SIZE.height / 2, z)
          .setRotation({
            x: 0,
            y: Math.sin(yaw / 2),
            z: 0,
            w: Math.cos(yaw / 2),
          })
          .setFriction(0.25)
          .setRestitution(0.15),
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
