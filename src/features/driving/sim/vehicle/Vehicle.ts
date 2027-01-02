import type RAPIER from "@dimforge/rapier3d-compat";
import { Quaternion, Vector3 } from "three";

import { Powertrain } from "@/features/driving/sim/powertrain";
import {
  PEAK_SLIP_RATIO,
  PEAK_SLIP_TANGENT,
  relaxSlip,
  tireForce,
  type TireMotion,
} from "@/features/driving/sim/tire";
import type { SurfaceLookup } from "@/features/driving/sim/surface";

import {
  AIR_DENSITY,
  BODY_CENTER_HEIGHT,
  BODY_HALF,
  BUMP_STOP,
  BUMP_STOP_RATE,
  FRONT_WEIGHT,
  GRAVITY,
  INERTIA,
  MASS_HEIGHT,
  STOCK_FEATURES,
  STOCK_SETUP,
  STOCK_TUNING,
  SUSPENSION_LENGTH,
  TRACK_WIDTH,
  WHEELBASE,
  WHEEL_INERTIA,
  WHEEL_RADIUS,
  WHEEL_SUBSTEPS,
} from "./constants";
import type { CarOptions } from "./options";
import type { CarSetup, DriverInput, VehiclePose, WheelState } from "./types";
import { approach, clamp, frontDriveShare } from "./utils";

type Rapier = typeof RAPIER;

/** Per-wheel values that stay fixed during one physics step */
type Contact = {
  motion: TireMotion;
  heading: Vector3;
  left: Vector3;
  normal: Vector3;
  friction: number;
  rollingDrag: number;
  brakeTorque: number;
  longImpulse: number;
  latImpulse: number;
};

const createContact = (): Contact => ({
  motion: { forwardSpeed: 0, leftSpeed: 0, treadSpeed: 0 },
  heading: new Vector3(),
  left: new Vector3(),
  normal: new Vector3(),
  friction: 1,
  rollingDrag: 0,
  brakeTorque: 0,
  longImpulse: 0,
  latImpulse: 0,
});

/**
 * Car model. Forward is +Z, left is +X, up is +Y, and the body origin is the
 * center of mass. Rapier moves the body and handles crashes; suspension, tires
 * and powertrain are computed here.
 */
export class Vehicle {
  readonly body: RAPIER.RigidBody;
  readonly wheels: WheelState[];
  readonly powertrain: Powertrain;
  /** What the car is like. Call `refit` after changing it */
  private readonly car: Readonly<CarOptions>;
  setup: CarSetup = { ...STOCK_SETUP };
  /** Both can be swapped at any time, the next step uses them */
  features = STOCK_FEATURES;
  tuning = STOCK_TUNING;

  /** Accelerations felt by the driver, in g */
  readonly acceleration = { forward: 0, left: 0 };
  absActive = false;
  tractionActive = false;
  stabilityActive = false;
  steerAngle = 0;
  forwardSpeed = 0;
  /** Slip angle of the rear axle (rad): negative = sliding to the right */
  drift = 0;

  private readonly rapier: Rapier;
  private readonly world: RAPIER.World;
  private readonly surfaces: SurfaceLookup;
  private readonly ray: RAPIER.Ray;
  private readonly contacts = [0, 1, 2, 3].map(createContact);

  private readonly position = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly velocity = new Vector3();
  private readonly lastVelocity = new Vector3();
  private readonly up = new Vector3();
  private readonly forward = new Vector3();
  private readonly left = new Vector3();
  private tractionCut = 1;
  /** Share of the dry grip that is left: a good driver steers less then */
  private wetShare = 1;

  constructor(
    rapier: Rapier,
    world: RAPIER.World,
    surfaces: SurfaceLookup,
    spawn: VehiclePose,
    car: Readonly<CarOptions>,
  ) {
    this.car = car;
    this.powertrain = new Powertrain(car);
    this.rapier = rapier;
    this.world = world;
    this.surfaces = surfaces;
    this.ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });

    this.body = world.createRigidBody(
      rapier.RigidBodyDesc.dynamic().setCanSleep(false).setCcdEnabled(true),
    );
    world.createCollider(
      rapier.ColliderDesc.roundCuboid(
        BODY_HALF.x - 0.1,
        BODY_HALF.y - 0.1,
        BODY_HALF.z - 0.1,
        0.1,
      )
        .setTranslation(
          0,
          BODY_CENTER_HEIGHT - MASS_HEIGHT,
          WHEELBASE * (FRONT_WEIGHT - 0.5) * -1,
        )
        .setDensity(0)
        .setFriction(0.3)
        .setRestitution(0.1),
      this.body,
    );

    this.wheels = [
      [true, true],
      [true, false],
      [false, true],
      [false, false],
    ].map(([front, left]) => ({
      mount: new Vector3(
        ((left ? 1 : -1) * TRACK_WIDTH) / 2,
        0,
        front ? WHEELBASE * (1 - FRONT_WEIGHT) : -WHEELBASE * FRONT_WEIGHT,
      ),
      front,
      left,
      slip: { long: 0, lat: 0 },
      angularSpeed: 0,
      rotation: 0,
      steerAngle: 0,
      suspensionLength: SUSPENSION_LENGTH,
      compression: 0,
      load: 0,
      grounded: false,
      absRelease: 1,
      slide: 0,
      contact: new Vector3(),
    }));
    this.refit();
    this.reset(spawn);
  }

  /** Gives the body the weight of the car, and its springs the right length */
  refit(): void {
    const { mass } = this.car;
    this.body.setAdditionalMassProperties(
      mass,
      { x: 0, y: 0, z: 0 },
      { x: INERTIA.x * mass, y: INERTIA.y * mass, z: INERTIA.z * mass },
      { x: 0, y: 0, z: 0, w: 1 },
      true,
    );
    this.applySetup(this.setup);
  }

  /** Applies a setup. Mounts move with the springs, so ride height stays put */
  applySetup(setup: CarSetup): void {
    this.setup = { ...setup };
    for (const wheel of this.wheels) {
      const share = wheel.front ? FRONT_WEIGHT : 1 - FRONT_WEIGHT;
      const restLoad = (this.car.mass * GRAVITY * share) / 2;
      const rate = this.springRate(wheel.front);
      wheel.mount.y =
        WHEEL_RADIUS - MASS_HEIGHT + SUSPENSION_LENGTH - restLoad / rate;
    }
  }

  reset({ position, rotation }: VehiclePose): void {
    const still = { x: 0, y: 0, z: 0 };
    this.body.setTranslation(
      { x: position.x, y: position.y + MASS_HEIGHT, z: position.z },
      true,
    );
    this.body.setRotation(rotation, true);
    this.body.setLinvel(still, true);
    this.body.setAngvel(still, true);
    this.lastVelocity.set(0, 0, 0);
    this.steerAngle = 0;
    this.tractionCut = 1;
    for (const wheel of this.wheels) {
      wheel.angularSpeed = 0;
      wheel.slip.long = 0;
      wheel.slip.lat = 0;
      wheel.absRelease = 1;
    }
    this.powertrain.reset();
  }

  /**
   * Adds this step's forces to the body. Call right before the world step.
   * @param dt - physics step (s)
   * @param driver - driver input
   */
  step(dt: number, driver: DriverInput): void {
    this.readBody(dt);
    this.updateSteering(dt, driver);
    this.updateSuspension(dt);
    const input = this.applyStability(driver);
    this.updateBrakes(dt, input);
    this.updateTraction(dt, input.throttle);
    this.powertrain.update(
      dt,
      this.setup.gearbox,
      // The real pedal: a stability cut must not look like lifting off
      driver,
      this.forwardSpeed,
      this.drivenSlip() > this.tuning.tractionSlip * 2,
    );

    const substep = dt / WHEEL_SUBSTEPS;
    for (let index = 0; index < WHEEL_SUBSTEPS; index += 1)
      this.stepWheels(substep, input);

    this.applyTireImpulses();
    this.applyAirDrag(dt);
  }

  private springRate(front: boolean): number {
    const { springFront, springRear } = this.car;
    return (front ? springFront : springRear) * this.setup.springs;
  }

  private readBody(dt: number): void {
    this.position.copy(this.body.translation());
    this.rotation.copy(this.body.rotation());
    this.velocity.copy(this.body.linvel());
    this.up.set(0, 1, 0).applyQuaternion(this.rotation);
    this.forward.set(0, 0, 1).applyQuaternion(this.rotation);
    this.left.set(1, 0, 0).applyQuaternion(this.rotation);
    this.forwardSpeed = this.velocity.dot(this.forward);

    // At the rear axle: in a clean turn only the nose moves sideways
    const yawRate = this.up.dot(this.body.angvel());
    const rearSpeed =
      this.velocity.dot(this.left) - yawRate * WHEELBASE * FRONT_WEIGHT;
    this.drift =
      this.forwardSpeed > 3 ? Math.atan2(rearSpeed, this.forwardSpeed) : 0;

    const change = this.lastVelocity
      .sub(this.velocity)
      .multiplyScalar(-1 / (dt * GRAVITY));
    const smoothing = Math.min(1, dt * 8);
    this.acceleration.forward +=
      (change.dot(this.forward) - this.acceleration.forward) * smoothing;
    this.acceleration.left +=
      (change.dot(this.left) - this.acceleration.left) * smoothing;
    this.lastVelocity.copy(this.velocity);
  }

  /**
   * Keys and sticks can only ask for full lock, so the lock shrinks with speed
   * to just past peak grip. In a slide the wheels also turn towards where the
   * car is going, so letting go of the keys calms it down.
   */
  private updateSteering(dt: number, input: DriverInput): void {
    const speed = Math.abs(this.forwardSpeed);
    const maxSteer = (this.car.steeringLock * Math.PI) / 180;
    const grip =
      this.car.tireFriction * this.setup.grip * this.wetShare * GRAVITY * 0.95;
    const { steerRate, steerSlip, selfSteerFree } = this.tuning;
    const lock = this.features.steeringLimit
      ? Math.min(
          maxSteer,
          Math.atan((WHEELBASE * grip) / Math.max(speed * speed, 1)) +
            PEAK_SLIP_TANGENT * steerSlip,
        )
      : maxSteer;
    const sliding = Math.max(0, Math.abs(this.drift) - selfSteerFree);
    const follow = this.features.selfSteer ? this.tuning.selfSteer : 0;
    const selfSteer = follow * Math.sign(this.drift) * sliding;
    const centering = input.steer === 0 || input.steer * this.steerAngle < 0;
    const rate =
      (this.setup.steeringSpeed * (centering ? 1.7 : 1) * steerRate) /
      (1 + speed / 22);
    this.steerAngle = approach(
      this.steerAngle,
      clamp(clamp(input.steer, -1, 1) * lock + selfSteer, -maxSteer, maxSteer),
      rate * dt,
    );

    // Ackermann: the inner wheel turns more, both point at the same center
    const curvature = Math.tan(this.steerAngle) / WHEELBASE;
    for (const wheel of this.wheels) {
      if (!wheel.front) continue;
      const offset = (curvature * TRACK_WIDTH) / 2;
      wheel.steerAngle = Math.atan(
        (curvature * WHEELBASE) / (wheel.left ? 1 - offset : 1 + offset),
      );
    }
  }

  private updateSuspension(dt: number): void {
    const origin = new Vector3();
    const arm = new Vector3();
    const reach = SUSPENSION_LENGTH + WHEEL_RADIUS;

    this.wheels.forEach((wheel, index) => {
      const contact = this.contacts[index];
      origin
        .copy(wheel.mount)
        .applyQuaternion(this.rotation)
        .add(this.position);
      this.ray.origin = { x: origin.x, y: origin.y, z: origin.z };
      this.ray.dir = { x: -this.up.x, y: -this.up.y, z: -this.up.z };
      const hit = this.world.castRayAndGetNormal(
        this.ray,
        reach,
        true,
        this.rapier.QueryFilterFlags.ONLY_FIXED,
      );
      wheel.grounded = hit !== null && this.up.dot(hit.normal) > 0.3;
      if (!hit || !wheel.grounded) {
        wheel.compression = 0;
        wheel.suspensionLength = SUSPENSION_LENGTH;
        return;
      }
      wheel.contact.copy(origin).addScaledVector(this.up, -hit.timeOfImpact);
      wheel.suspensionLength = Math.max(0, hit.timeOfImpact - WHEEL_RADIUS);
      wheel.compression = SUSPENSION_LENGTH - wheel.suspensionLength;
      contact.normal.copy(hit.normal);

      const pointVelocity = arm.copy(this.body.velocityAtPoint(wheel.contact));
      const steer = wheel.steerAngle;
      contact.heading
        .copy(this.forward)
        .multiplyScalar(Math.cos(steer))
        .addScaledVector(this.left, Math.sin(steer));
      contact.heading
        .addScaledVector(contact.normal, -contact.heading.dot(contact.normal))
        .normalize();
      contact.left.crossVectors(contact.normal, contact.heading);
      contact.motion.forwardSpeed = pointVelocity.dot(contact.heading);
      contact.motion.leftSpeed = pointVelocity.dot(contact.left);

      const surface = this.surfaces(wheel.contact.x, wheel.contact.z);
      contact.friction = this.car.tireFriction * this.setup.grip * surface.grip;
      contact.rollingDrag = surface.rollingDrag;
      if (wheel.front) this.wetShare = surface.share;

      const closing = -pointVelocity.dot(contact.normal);
      const damper =
        (wheel.front ? this.car.damperFront : this.car.damperRear) *
        this.setup.dampers;
      const overTravel = Math.max(0, wheel.compression - BUMP_STOP);
      wheel.load =
        wheel.compression * this.springRate(wheel.front) +
        overTravel * BUMP_STOP_RATE +
        closing * damper;
    });

    for (const axle of [0, 2]) {
      const [left, right] = [this.wheels[axle], this.wheels[axle + 1]];
      const rate = left.front ? this.car.antiRollFront : this.car.antiRollRear;
      const transfer =
        rate * this.setup.antiRoll * (left.compression - right.compression);
      left.load += transfer;
      right.load -= transfer;
    }

    this.wheels.forEach((wheel, index) => {
      if (!wheel.grounded) {
        wheel.load = 0;
        return;
      }
      wheel.load = clamp(wheel.load, 0, this.car.mass * GRAVITY * 4);
      const { normal } = this.contacts[index];
      this.body.applyImpulseAtPoint(
        arm.copy(normal).multiplyScalar(wheel.load * dt),
        wheel.contact,
        true,
      );
    });
  }

  /** Cuts the throttle when the front tires run out of grip in a turn */
  private applyStability(input: DriverInput): DriverInput {
    this.stabilityActive = false;
    const { stability } = this.setup;
    const { stabilityMinSpeed } = this.car;
    if (!stability || this.forwardSpeed < stabilityMinSpeed) return input;
    const [left, right] = this.wheels;
    const used =
      (left.slip.lat * left.load + right.slip.lat * right.load) /
      Math.max(1, left.load + right.load) /
      PEAK_SLIP_TANGENT;
    const { stabilityStart, stabilityFull } = this.tuning;
    const demand =
      (Math.abs(used) - stabilityStart) /
      Math.max(0.01, stabilityFull - stabilityStart);
    // Fades in with speed, so it never pins a slow car on grass
    const fade = this.forwardSpeed / stabilityMinSpeed - 1;
    const excess = clamp(demand, 0, 1) * clamp(fade, 0, 1);
    if (excess === 0) return input;
    this.stabilityActive = excess > 0.15 && input.throttle > 0.05;
    return { ...input, throttle: input.throttle * (1 - excess) };
  }

  private updateBrakes(dt: number, input: DriverInput): void {
    this.absActive = false;
    const { absSlip } = this.tuning;
    this.wheels.forEach((wheel, index) => {
      const contact = this.contacts[index];
      const speed = Math.abs(contact.motion.forwardSpeed);
      // Wheel speed leads the tire force, so it is what the ABS reacts to
      const tread = Math.abs(wheel.angularSpeed) * WHEEL_RADIUS;
      const slip = (speed - tread) / Math.max(speed, 4);
      const limiting = this.setup.abs && speed > 2 && input.brake > 0;
      const spare = clamp((absSlip - slip) / absSlip, -2, 1);
      wheel.absRelease = clamp(
        wheel.absRelease + (limiting ? spare * this.car.absRate : 4) * dt,
        0.05,
        1,
      );
      if (limiting && wheel.absRelease < 0.95) this.absActive = true;
      const { brakeBias, brakes } = this.setup;
      const share = (wheel.front ? brakeBias : 1 - brakeBias) / 2;
      contact.brakeTorque =
        this.car.brakeTorque * brakes * share * input.brake * wheel.absRelease +
        (wheel.front ? 0 : this.car.handbrakeTorque * input.handbrake);
    });
  }

  private updateTraction(dt: number, throttle: number): void {
    const { tractionSlip } = this.tuning;
    const spare = (tractionSlip - this.drivenSlip()) / tractionSlip;
    this.tractionCut = this.setup.tractionControl
      ? clamp(
          this.tractionCut + clamp(spare, -2, 0.5) * this.car.tractionRate * dt,
          0.05,
          1,
        )
      : 1;
    this.tractionActive = throttle > 0.05 && this.tractionCut < 0.95;
  }

  /** Wheelspin of the worst driven wheel, softened when almost stopped */
  private drivenSlip(): number {
    const front = frontDriveShare(this.setup.layout);
    const direction = this.powertrain.gear < 0 ? -1 : 1;
    return Math.max(
      ...this.wheels.map((wheel, index) => {
        const driven = (wheel.front ? front : 1 - front) > 0;
        if (!driven || !wheel.grounded) return 0;
        const { forwardSpeed } = this.contacts[index].motion;
        const spin = wheel.angularSpeed * WHEEL_RADIUS - forwardSpeed;
        return (spin * direction) / Math.max(Math.abs(forwardSpeed), 8);
      }),
    );
  }

  private stepWheels(dt: number, input: DriverInput): void {
    const front = frontDriveShare(this.setup.layout);
    const load = { wheelSpeed: 0, wheelTorque: 0, inverseInertia: 0 };
    const roadTorques = this.wheels.map((wheel, index) => {
      const contact = this.contacts[index];
      const { motion } = contact;
      motion.treadSpeed = wheel.angularSpeed * WHEEL_RADIUS;
      const force = wheel.grounded
        ? tireForce(wheel.slip, motion, wheel.load, contact.friction)
        : { long: 0, lat: 0 };
      contact.longImpulse += force.long * dt;
      contact.latImpulse += force.lat * dt;
      if (wheel.grounded) relaxSlip(wheel.slip, motion, dt);

      // Half the axle share per wheel: the differential splits torque evenly
      const share = (wheel.front ? front : 1 - front) / 2;
      const torque = -force.long * WHEEL_RADIUS;
      const spin = clamp(wheel.angularSpeed * 2, -1, 1);
      load.wheelSpeed += share * wheel.angularSpeed;
      load.wheelTorque += share * (torque - spin * contact.brakeTorque);
      load.inverseInertia += (share * share) / WHEEL_INERTIA;
      return torque;
    });
    load.wheelTorque *=
      load.inverseInertia > 0 ? 1 / (WHEEL_INERTIA * load.inverseInertia) : 0;

    const creep =
      this.features.creep &&
      this.setup.gearbox === "automatic" &&
      input.brake === 0 &&
      input.handbrake === 0;
    const driveTorque = this.powertrain.step(
      dt,
      input.throttle * this.tractionCut,
      this.setup.power,
      load,
      creep,
    );

    this.wheels.forEach((wheel, index) => {
      const contact = this.contacts[index];
      const share = (wheel.front ? front : 1 - front) / 2;
      const free =
        wheel.angularSpeed +
        ((roadTorques[index] + driveTorque * share) / WHEEL_INERTIA) * dt;
      const resistance =
        contact.brakeTorque + contact.rollingDrag * wheel.load * WHEEL_RADIUS;
      wheel.angularSpeed = approach(free, 0, (resistance / WHEEL_INERTIA) * dt);
      wheel.rotation =
        (wheel.rotation + wheel.angularSpeed * dt) % (Math.PI * 2);
    });
  }

  private applyTireImpulses(): void {
    const impulse = new Vector3();
    this.wheels.forEach((wheel, index) => {
      const contact = this.contacts[index];
      if (wheel.grounded) {
        impulse
          .copy(contact.heading)
          .multiplyScalar(contact.longImpulse)
          .addScaledVector(contact.left, contact.latImpulse);
        this.body.applyImpulseAtPoint(impulse, wheel.contact, true);
      }
      contact.longImpulse = 0;
      contact.latImpulse = 0;
      wheel.slide = wheel.grounded
        ? Math.hypot(
            wheel.slip.long / PEAK_SLIP_RATIO,
            wheel.slip.lat / PEAK_SLIP_TANGENT,
          )
        : 0;
    });
  }

  private applyAirDrag(dt: number): void {
    const drag = 0.5 * AIR_DENSITY * this.car.dragArea;
    const impulse = this.velocity
      .clone()
      .multiplyScalar(-drag * this.velocity.length() * dt);
    this.body.applyImpulse(impulse, true);
  }
}
