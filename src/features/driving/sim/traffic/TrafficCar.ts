import type RAPIER from "@dimforge/rapier3d-compat";

import { createPose, follow } from "@/features/driving/sim/pose";
import {
  isBright,
  TurnSignal,
  type LitSides,
} from "@/features/driving/sim/turnSignals";
import { WHEEL_RADIUS } from "@/features/driving/sim/vehicle";

import { BRAKE_LIGHT, CAR } from "./constants";
import type { Driver } from "./Driver";
import type { TrafficOptions } from "./options";
import { LaneChange } from "./LaneChange";
import type { Spot } from "./Path";
import { Sway } from "./Sway";
import { Turn, type Lane, type RoadUser, type Way } from "./types";

const angleBetween = (from: number, to: number) => {
  const turn = (to - from) % (Math.PI * 2);
  if (turn > Math.PI) return turn - Math.PI * 2;
  return turn < -Math.PI ? turn + Math.PI * 2 : turn;
};

/**
 * Car of somebody else. It follows its lane until something hits it: then it
 * is a loose body that slides and spins like any other
 */
export class TrafficCar implements RoadUser {
  readonly pose = createPose();
  readonly body: RAPIER.RigidBody;
  readonly color: number;
  readonly driver: Driver;
  private readonly options: Readonly<TrafficOptions>;
  private readonly blinkTime: () => number;
  leg: Lane | Way;
  lastLeg: Lane | Way | undefined;
  next: Lane | Way;
  /** Center of the car, from the start of its leg (m) */
  at = 0;
  speed = 0;
  /** What the driver wants, and what the pedals give so far (m/s2) */
  wanted = 0;
  acceleration = 0;
  /** Turn it has reserved in a junction */
  holding: Way | undefined;
  /** Time standing at the stop line (s) */
  waited = 0;
  /** Lane it would like to change to, and for how long already (s) */
  wish: { lane: Lane; time: number } | undefined;
  /** On the way from the lane beside */
  private change: LaneChange | undefined;
  /** This driver does not signal the next turn */
  forgetsSignal = false;
  /** Seconds since it was hit, or undefined while it drives */
  loose: number | undefined;

  x = 0;
  z = 0;
  yaw = 0;
  readonly heading = { x: 0, z: 1 };
  readonly velocity = { x: 0, z: 0 };
  /** Front wheels, positive = left (rad) */
  steerAngle = 0;
  wheelRotation = 0;
  /** Movement of the body over its wheels */
  readonly sway = new Sway();
  /** Brake pedal down, enough for the lights */
  private slowing = false;
  private clock: number;

  constructor(
    rapier: typeof RAPIER,
    world: RAPIER.World,
    lane: Lane,
    random: () => number,
    colors: number,
    driver: Driver,
    options: Readonly<TrafficOptions>,
    blinkTime: () => number,
  ) {
    this.options = options;
    this.blinkTime = blinkTime;
    this.leg = lane;
    this.next = lane.ways[0];
    this.color = Math.floor(random() * colors);
    this.driver = driver;
    this.clock = random();
    this.body = world.createRigidBody(
      rapier.RigidBodyDesc.dynamic().setCanSleep(false).setAngularDamping(0.6),
    );
    world.createCollider(
      rapier.ColliderDesc.roundCuboid(
        CAR.halfWidth - 0.1,
        CAR.halfHeight - 0.1,
        CAR.halfLength - 0.1,
        0.1,
      )
        .setTranslation(0, CAR.halfHeight + 0.03, 0)
        .setMass(CAR.mass)
        .setFriction(0.5)
        .setRestitution(0.1),
      this.body,
    );
  }

  /** Distance from the front bumper to the end of the leg (m) */
  get toEnd(): number {
    return this.leg.path.length - this.at - CAR.halfLength;
  }

  /** Side it is going to turn to, when there is a choice */
  get signal(): TurnSignal {
    if (this.loose !== undefined) return TurnSignal.Hazard;
    if (this.forgetsSignal) return TurnSignal.Off;
    const side =
      this.change?.side ?? (this.wish && this.sideOf(this.wish.lane));
    if (side) return side;
    const way = this.leg.kind === "way" ? this.leg : this.next;
    if (way.kind !== "way" || way.from.ways.length < 2) return TurnSignal.Off;
    if (this.leg.kind === "lane" && this.toEnd > this.options.signalDistance)
      return TurnSignal.Off;
    if (way.turn === Turn.Ahead) return TurnSignal.Off;
    return way.turn === Turn.Left ? TurnSignal.Left : TurnSignal.Right;
  }

  get lit(): LitSides {
    const { signal } = this;
    const bright = isBright(this.clock, this.blinkTime());
    const both = signal === TurnSignal.Hazard;
    return {
      left: bright && (both || signal === TurnSignal.Left),
      right: bright && (both || signal === TurnSignal.Right),
    };
  }

  get braking(): boolean {
    return this.loose !== undefined || this.slowing || this.speed < 0.1;
  }

  /** @param ahead - from the center, also across the next legs (m) */
  spotAhead(ahead: number): Spot {
    const distance = this.at + ahead;
    const { length } = this.leg.path;
    if (distance < 0 && this.lastLeg)
      return this.lastLeg.path.at(this.lastLeg.path.length + distance);
    if (distance <= length)
      return this.change
        ? this.change.spot(this.leg.path, distance)
        : this.leg.path.at(distance);
    const beyond = distance - length;
    if (this.next.kind === "lane" || beyond <= this.next.path.length)
      return this.next.path.at(beyond);
    return this.next.to.path.at(beyond - this.next.path.length);
  }

  /** Puts the car on a lane, standing still */
  place(lane: Lane, at: number, way: Way): void {
    this.leg = lane;
    this.lastLeg = undefined;
    this.next = way;
    this.at = at;
    this.speed = 0;
    this.wanted = 0;
    this.acceleration = 0;
    this.sway.rest();
    this.holding = undefined;
    this.waited = 0;
    this.wish = undefined;
    this.change = undefined;
    this.driver.forget();
    this.attach();
    this.aim();
    this.body.setTranslation({ x: this.x, y: 0, z: this.z }, true);
    this.body.setRotation(this.rotation, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    // Twice, so it is not drawn sliding from the old place
    follow(this.pose, this.body);
    follow(this.pose, this.body);
  }

  /** @returns whether it is between two lanes */
  get changing(): boolean {
    return this.change !== undefined;
  }

  /**
   * Starts to move to the lane beside
   * @param lane - parallel to its own
   * @param way - where it goes after that lane
   * @param length - road it takes (m)
   */
  changeLane(lane: Lane, way: Way, length: number): void {
    this.change = new LaneChange(
      this.leg.path,
      lane.path,
      this.sideOf(lane),
      // The front wheels go first
      this.at + CAR.axle,
      length,
    );
    this.leg = lane;
    this.lastLeg = undefined;
    this.next = way;
    this.wish = undefined;
  }

  /** Moves along the lane, by giving the body the speed that gets it there */
  drive(seconds: number): void {
    this.clock += seconds;
    if (this.loose !== undefined) {
      this.loose += seconds;
      this.sway.step(this.options, 0, 0, seconds);
      return;
    }
    this.press(seconds);
    const last = { speed: this.speed, yaw: this.yaw };
    this.speed = Math.max(0, this.speed + this.acceleration * seconds);
    // Nothing pushes the body once the car stands still
    if (this.speed === 0) this.acceleration = Math.max(0, this.acceleration);
    this.at += this.speed * seconds;
    if (this.change && this.at - CAR.axle > this.change.end)
      this.change = undefined;
    this.wheelRotation += (this.speed * seconds) / WHEEL_RADIUS;
    this.aim();
    this.sway.step(
      this.options,
      (this.speed - last.speed) / seconds,
      (this.speed * angleBetween(last.yaw, this.yaw)) / seconds,
      seconds,
    );
    const { x, z } = this.body.translation();
    const yaw = this.bodyYaw();
    this.body.setLinvel(
      { x: (this.x - x) / seconds, y: 0, z: (this.z - z) / seconds },
      true,
    );
    this.body.setAngvel(
      { x: 0, y: angleBetween(yaw, this.yaw) / seconds, z: 0 },
      true,
    );
  }

  /** After the physics step: where the car really is */
  settle(): void {
    follow(this.pose, this.body);
    if (this.loose === undefined) {
      this.velocity.x = this.heading.x * this.speed;
      this.velocity.z = this.heading.z * this.speed;
      return;
    }
    const { x, z } = this.body.linvel();
    this.velocity.x = x;
    this.velocity.z = z;
    this.x = this.pose.position.x;
    this.z = this.pose.position.z;
    this.turnTo(this.bodyYaw());
    this.speed = Math.hypot(x, z);
  }

  /** Lets go of the lane after a hit */
  crash(): void {
    if (this.loose !== undefined) return;
    this.loose = 0;
    this.wish = undefined;
    this.body.setGravityScale(1, true);
    this.body.lockRotations(false, true);
  }

  /** @returns whether it still stands in its lane, ready to go on */
  canGoOn(): boolean {
    const spot = this.spotAhead(0);
    const front = this.spotAhead(CAR.axle);
    const wanted = Math.atan2(front.x - spot.x, front.z - spot.z);
    return (
      this.speed < 0.1 &&
      Math.hypot(spot.x - this.x, spot.z - this.z) < 0.25 &&
      Math.abs(angleBetween(wanted, this.yaw)) < 0.06
    );
  }

  attach(): void {
    this.loose = undefined;
    this.speed = 0;
    this.body.setGravityScale(0, true);
    this.body.setEnabledRotations(false, true, false, true);
  }

  /** Moves the foot toward what the driver wants, faster when it is urgent */
  private press(seconds: number): void {
    const { panic, slam } = this.options;
    const { brake, pedal } = this.driver;
    const urgency = (-this.wanted - brake) / Math.max(0.1, panic - brake);
    const share = Math.min(1, Math.max(0, urgency));
    const reach = (pedal + share * Math.max(0, slam - pedal)) * seconds;
    const missing = this.wanted - this.acceleration;
    this.acceleration += Math.min(reach, Math.max(-reach, missing));
    const { on, off, rolling } = BRAKE_LIGHT;
    // The foot stays on the pedal until the car stands still
    const release = this.speed < rolling ? 0 : -off;
    this.slowing = this.acceleration < (this.slowing ? release : -on);
  }

  private sideOf(lane: Lane): "left" | "right" {
    const { x, z } = lane.path.at(this.at);
    const { heading } = lane.approach;
    const left = (x - this.x) * heading.z - (z - this.z) * heading.x;
    return left > 0 ? TurnSignal.Left : TurnSignal.Right;
  }

  private get rotation() {
    return {
      x: 0,
      y: Math.sin(this.yaw / 2),
      z: 0,
      w: Math.cos(this.yaw / 2),
    };
  }

  private bodyYaw(): number {
    const { x, y, z, w } = this.body.rotation();
    return Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y));
  }

  /** Both axles stay on the path, so the car turns like a real one */
  private aim(): void {
    const front = this.spotAhead(CAR.axle);
    const rear = this.spotAhead(-CAR.axle);
    this.x = (front.x + rear.x) / 2;
    this.z = (front.z + rear.z) / 2;
    this.turnTo(Math.atan2(front.x - rear.x, front.z - rear.z));
    const beyond = this.spotAhead(CAR.axle + 0.5);
    this.steerAngle = angleBetween(
      this.yaw,
      Math.atan2(beyond.x - front.x, beyond.z - front.z),
    );
  }

  private turnTo(yaw: number): void {
    this.yaw = yaw;
    this.heading.x = Math.sin(yaw);
    this.heading.z = Math.cos(yaw);
  }
}
