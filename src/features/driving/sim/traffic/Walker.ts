import type { Footway } from "./footpaths";
import type { PeopleOptions } from "./options";

/** Most sideways distance to the middle of the walking line (m) */
const SPREAD = 0.5;

/** Somebody on foot */
export class Walker {
  way: Footway;
  /** Walks from the first end of the way to the second */
  forward: boolean;
  /** From where it started on this way (m) */
  at: number;
  /** At the kerb, until it is safe */
  waiting = false;
  /** Seconds it has been standing behind a car */
  blocked = 0;
  /** Seconds left on the ground */
  down = 0;
  /** Seconds left jumping aside, and where to */
  readonly escape = { time: 0, x: 0, z: 0 };
  /** From the slowest to the fastest, 0 to 1 */
  private readonly temper: number;
  private readonly options: Readonly<PeopleOptions>;
  /** For the looks: clothes, hair, size */
  readonly style: number;

  x = 0;
  z = 0;
  yaw = 0;
  /** Real speed now, and distance walked, which moves the legs */
  speed = 0;
  walked = 0;
  private readonly side: number;
  private readonly slide = { x: 0, z: 0 };

  constructor(
    way: Footway,
    random: () => number,
    options: Readonly<PeopleOptions>,
  ) {
    this.options = options;
    this.way = way;
    this.forward = random() < 0.5;
    this.at = random() * way.path.length;
    this.temper = random();
    this.style = Math.floor(random() * 1e6);
    this.side = 0.1 + random() * (SPREAD - 0.1);
    this.jump();
  }

  /** Walking speed (m/s) */
  get pace(): number {
    const { slowestWalk, fastestWalk } = this.options;
    return slowestWalk + this.temper * (fastestWalk - slowestWalk);
  }

  get length(): number {
    return this.way.path.length;
  }

  /** On the road: cars have to mind it */
  get onRoad(): boolean {
    return this.down > 0 || (!!this.way.crossing && !this.waiting);
  }

  /** @param ahead - from where it is now, along its way (m) */
  spotAhead(ahead: number): { x: number; z: number } {
    const { path } = this.way;
    const clamped = Math.max(0, Math.min(path.length, this.at + ahead));
    const place = (along: number) =>
      path.at(this.forward ? along : path.length - along);
    const spot = place(clamped);
    const beyond = place(clamped + 0.1);
    const [x, z] = [(beyond.x - spot.x) * 10, (beyond.z - spot.z) * 10];
    // People keep to the right, each at their own distance
    return { x: spot.x - z * this.side, z: spot.z + x * this.side };
  }

  /** Right to its place, without walking there */
  jump(): void {
    const { x, z } = this.spotAhead(0);
    const beyond = this.spotAhead(0.2);
    Object.assign(this, { x, z, speed: 0 });
    this.yaw = Math.atan2(beyond.x - x, beyond.z - z);
  }

  turnAround(): void {
    this.forward = !this.forward;
    this.at = this.length - this.at;
    this.blocked = 0;
  }

  /** @param velocity - of the car that hits it */
  knockDown(velocity: { x: number; z: number }): void {
    this.down = this.options.downTime;
    this.escape.time = 0;
    this.slide.x = velocity.x * 0.8;
    this.slide.z = velocity.z * 0.8;
  }

  /**
   * @param seconds - step length
   * @param going - walks on, or stands where it is
   */
  move(seconds: number, going: boolean): void {
    if (this.down > 0) {
      this.slideOn(seconds);
      return;
    }
    const { escape } = this;
    const [x, z] = [this.x, this.z];
    if (escape.time > 0) {
      escape.time -= seconds;
      this.x += escape.x * this.options.run * seconds;
      this.z += escape.z * this.options.run * seconds;
    } else {
      if (going) this.at += this.pace * seconds;
      // Cuts corners a little instead of turning on the spot
      const target = this.spotAhead(0.3);
      const [dx, dz] = [target.x - x, target.z - z];
      const distance = Math.hypot(dx, dz);
      const step = going ? Math.min(distance, this.pace * 1.15 * seconds) : 0;
      if (distance > 0) {
        this.x += (dx / distance) * step;
        this.z += (dz / distance) * step;
      }
    }
    const [dx, dz] = [this.x - x, this.z - z];
    const moved = Math.hypot(dx, dz);
    this.speed = moved / seconds;
    this.walked += moved;
    if (moved > 1e-5) this.turnTo(Math.atan2(dx, dz), seconds);
  }

  private slideOn(seconds: number): void {
    const { slide } = this;
    this.down -= seconds;
    this.speed = 0;
    this.x += slide.x * seconds;
    this.z += slide.z * seconds;
    const speed = Math.hypot(slide.x, slide.z);
    const slower = Math.max(0, 1 - (7 * seconds) / Math.max(speed, 1e-3));
    slide.x *= slower;
    slide.z *= slower;
  }

  private turnTo(yaw: number, seconds: number): void {
    const turn = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
    this.yaw += turn * Math.min(1, seconds * 8);
  }
}
