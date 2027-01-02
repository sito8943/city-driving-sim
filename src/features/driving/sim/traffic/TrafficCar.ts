import type RAPIER from "@dimforge/rapier3d-compat";

import { createPose, follow } from "@/features/driving/sim/pose";
import {
  isBright,
  TurnSignal,
  type LitSides,
} from "@/features/driving/sim/turnSignals";
import { WHEEL_RADIUS } from "@/features/driving/sim/vehicle";

import { BRAKE_LIGHT, CAR, PULL_OVER } from "./constants";
import type { Driver } from "./Driver";
import type { TrafficOptions } from "./options";
import { Horn } from "./Horn";
import { LaneChange } from "./LaneChange";
import type { RoadPoint, Spot } from "./Path";
import { Sway } from "./Sway";
import { roadAfter } from "./strips";
import {
  Turn,
  type Lane,
  type Road,
  type RoadUser,
  type Strip,
  type Way,
} from "./types";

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
  leg: Road;
  lastLeg: Road | undefined;
  /** Nothing where a lane of the highway ends */
  next: Road | undefined;
  /** Center of the car, from the start of its leg (m) */
  at = 0;
  speed = 0;
  /** Road since it started (m) */
  private driven = 0;
  /** What the driver wants, and what the pedals give so far (m/s2) */
  wanted = 0;
  acceleration = 0;
  /** Turn it has reserved in a junction */
  holding: Way | undefined;
  /** Turns although its light has just changed */
  goesAnyway = false;
  /** Time standing at the stop line (s) */
  waited = 0;
  /** Lane it would like to change to, and for how long already (s) */
  wish: { lane: Lane | Strip; time: number } | undefined;
  /** On the highway: takes the next exit */
  exits = false;
  /** Since it last changed lane (s) */
  sinceChange = 0;
  /** On the way from the lane beside */
  private change: LaneChange | undefined;
  /** This driver does not signal the next turn */
  forgetsSignal = false;
  /** Drives for the police */
  police = false;
  /** Whom the police go after */
  duty: RoadUser | undefined;
  /** Has to stop beside the road, where there is room */
  pulled = false;
  /** To the right of its lane, out of the way (m) */
  aside = 0;
  readonly horn = new Horn();
  /** Seconds since it was hit, or undefined while it drives */
  loose: number | undefined;

  x = 0;
  y = 0;
  z = 0;
  yaw = 0;
  /** Nose down, as on the way off a bridge (rad) */
  pitch = 0;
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
    road: Road,
    random: () => number,
    colors: number,
    driver: Driver,
    options: Readonly<TrafficOptions>,
    blinkTime: () => number,
  ) {
    this.options = options;
    this.blinkTime = blinkTime;
    this.leg = road;
    this.next = undefined;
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
    if (this.loose !== undefined || (this.pulled && this.speed < 1))
      return TurnSignal.Hazard;
    if (this.pulled || this.aside > 0.2)
      return this.pulled ? TurnSignal.Right : TurnSignal.Left;
    if (this.forgetsSignal) return TurnSignal.Off;
    const side =
      this.change?.side ?? (this.wish && this.sideOf(this.wish.lane));
    if (side) return side;
    const way = this.leg.kind === "way" ? this.leg : this.next;
    if (way?.kind !== "way" || way.from.ways.length < 2) return TurnSignal.Off;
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
  spotAhead(ahead: number): RoadPoint {
    const distance = this.at + ahead;
    const spot = this.laneAt(distance);
    const right =
      (this.change?.right(distance) ?? 0) +
      this.driver.error.right(this.driven + ahead) +
      this.aside;
    if (right === 0) return spot;
    const { x, z } = this.directionAt(distance);
    return { x: spot.x - z * right, y: spot.y, z: spot.z + x * right };
  }

  /** Measured over some road: lanes have a slight corner where they join */
  private directionAt(distance: number): Spot {
    const [from, to] = [this.laneAt(distance - 2), this.laneAt(distance + 2)];
    const [x, z] = [to.x - from.x, to.z - from.z];
    const length = Math.hypot(x, z);
    return { x: x / length, z: z / length };
  }

  /** Middle of its lane, and of the roads before and after it */
  private laneAt(distance: number): RoadPoint {
    const { lastLeg } = this;
    if (distance < 0 && lastLeg)
      return lastLeg.path.at(lastLeg.path.length + distance);
    let leg = this.leg;
    let at = distance;
    let following = this.next;
    while (at > leg.path.length && following) {
      at -= leg.path.length;
      leg = following;
      following = roadAfter(leg);
    }
    return leg.path.at(at);
  }

  /** Goes on in the next road, with the rest of what it has driven */
  enter(next: Road): void {
    const { length } = this.leg.path;
    this.at -= length;
    this.change?.carryOver(length);
    this.lastLeg = this.leg;
    this.leg = next;
    if (next.kind === "way") this.driver.error.startTurn(next, this.driven);
    this.goesAnyway = false;
    this.waited = 0;
    this.wish = undefined;
  }

  /** Puts the car on a lane, standing still */
  place(road: Lane | Strip, at: number, next: Road | undefined): void {
    this.leg = road;
    this.lastLeg = road.kind === "strip" ? road.before : undefined;
    this.next = next;
    this.exits = false;
    this.sinceChange = 0;
    this.at = at;
    this.speed = 0;
    this.wanted = 0;
    this.acceleration = 0;
    this.sway.rest();
    this.holding = undefined;
    this.goesAnyway = false;
    this.waited = 0;
    this.wish = undefined;
    this.change = undefined;
    this.pulled = false;
    this.aside = 0;
    this.driver.forget();
    this.horn.forget();
    this.attach();
    this.aim();
    this.body.setTranslation({ x: this.x, y: this.y, z: this.z }, true);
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
   * @param next - where it goes after that lane
   * @param length - road it takes (m)
   */
  changeLane(lane: Lane | Strip, next: Road | undefined, length: number): void {
    // Lanes in a bend are not equally long
    this.at = (this.at * lane.path.length) / this.leg.path.length;
    this.leg = lane;
    this.lastLeg = lane.kind === "strip" ? lane.before : undefined;
    this.next = next;
    // Measured from where it is, maybe half way through another change, and
    // across the new lane: the old one may not be parallel
    const { x, z } = this.laneAt(this.at);
    const along = this.directionAt(this.at);
    const [dx, dz] = [this.x - x, this.z - z];
    this.at += dx * along.x + dz * along.z;
    // Its own error is added later
    const back =
      dz * along.x -
      dx * along.z -
      this.driver.error.right(this.driven) -
      this.aside;
    this.change = new LaneChange(
      back > 0 ? TurnSignal.Left : TurnSignal.Right,
      back,
      // The front wheels go first
      this.at + CAR.axle,
      length,
    );
    this.wish = undefined;
    this.sinceChange = 0;
  }

  /**
   * Moves along the lane, by giving the body the speed that gets it there
   * @param seconds - step length
   * @param aside - wanted distance to the right of the lane (m)
   */
  drive(seconds: number, aside = 0): void {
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
    this.driven += this.speed * seconds;
    const slide = this.speed * seconds * PULL_OVER.slant;
    this.aside += Math.min(slide, Math.max(-slide, aside - this.aside));
    this.sinceChange += seconds;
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
    const { x, y, z } = this.body.translation();
    this.body.setLinvel(
      {
        x: (this.x - x) / seconds,
        y: (this.y - y) / seconds,
        z: (this.z - z) / seconds,
      },
      true,
    );
    this.body.setAngvel(this.spin(seconds), true);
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
    this.y = this.pose.position.y;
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
  }

  /** Moves the foot toward what the driver wants, faster when it is urgent */
  private press(seconds: number): void {
    const { slam } = this.options;
    const { brake, panic, pedal } = this.driver;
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

  private sideOf(lane: Lane | Strip): "left" | "right" {
    return this.toLeft(lane, this.at) > 0 ? TurnSignal.Left : TurnSignal.Right;
  }

  /** How far to the left of the car a lane is (m) */
  private toLeft(lane: Lane | Strip, at: number): number {
    const { x, z } = lane.path.at(at);
    return (x - this.x) * this.heading.z - (z - this.z) * this.heading.x;
  }

  /** First the slope, then the direction */
  private get rotation() {
    const [sinYaw, cosYaw] = [Math.sin(this.yaw / 2), Math.cos(this.yaw / 2)];
    const [sin, cos] = [Math.sin(this.pitch / 2), Math.cos(this.pitch / 2)];
    return {
      x: cosYaw * sin,
      y: sinYaw * cos,
      z: -sinYaw * sin,
      w: cosYaw * cos,
    };
  }

  /** Turning speed that brings the body to its place in one step (rad/s) */
  private spin(seconds: number) {
    const a = this.rotation;
    const b = this.body.rotation();
    const x = -a.w * b.x + a.x * b.w - a.y * b.z + a.z * b.y;
    const y = -a.w * b.y + a.x * b.z + a.y * b.w - a.z * b.x;
    const z = -a.w * b.z - a.x * b.y + a.y * b.x + a.z * b.w;
    const w = a.w * b.w + a.x * b.x + a.y * b.y + a.z * b.z;
    const size = Math.hypot(x, y, z);
    if (size < 1e-9) return { x: 0, y: 0, z: 0 };
    const rate =
      (2 * Math.atan2(size, Math.abs(w)) * (Math.sign(w) || 1)) /
      (size * seconds);
    return { x: x * rate, y: y * rate, z: z * rate };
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
    this.y = (front.y + rear.y) / 2;
    this.pitch = -Math.atan2(front.y - rear.y, CAR.axle * 2);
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
