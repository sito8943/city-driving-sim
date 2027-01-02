import { Vector3 } from "three";

import type { City } from "@/features/driving/sim/city";
import { SurfaceKind } from "@/features/driving/sim/surface";

import type { RuleOptions } from "./options";
import { StopLine } from "./StopLine";
import { Offense, type Deed, type Hit } from "./types";

/** Things that are over at once can still be seen for a moment (s) */
const LINGER = 1.5;

/** Slower than this nobody minds where the car is (m/s) */
const MOVING = 2;

/** The middle of the car is this far over the middle of the road (m) */
const OVER_MIDDLE = 0.6;

type Lasting = "speeding" | "wrongWay" | "sidewalk" | "noLights";

/** What the car does now */
export type Motion = {
  position: { x: number; y: number; z: number };
  velocity: { x: number; z: number };
  /** Without lights when they are needed */
  unlit?: boolean;
};

/** Notices every rule the player breaks, whether somebody sees it or not */
export class RuleWatch {
  /** Rules being broken now, or a moment ago */
  readonly active = new Set<Deed>();
  /** Rules broken since the start */
  count = 0;
  private readonly city: City;
  private readonly options: Readonly<RuleOptions>;
  private readonly line: StopLine;
  /** For how long each of them goes on already (s) */
  private readonly since: Record<Lasting, number> = {
    speeding: 0,
    wrongWay: 0,
    sidewalk: 0,
    noLights: 0,
  };
  private readonly lasting = new Map<Lasting, Deed>();
  /** Time left to those that are over at once (s) */
  private readonly fading = new Map<Deed, number>();
  /** Limit that counts: a lower one takes a while */
  private limit: { kmh: number; lower: number } | undefined;
  private readonly heading = new Vector3();
  private readonly position = new Vector3();

  constructor(city: City, options: Readonly<RuleOptions>) {
    this.city = city;
    this.options = options;
    this.line = new StopLine(city);
  }

  /** A new drive */
  reset(): void {
    this.active.clear();
    this.lasting.clear();
    this.fading.clear();
    this.limit = undefined;
    this.count = 0;
    for (const kind of Object.keys(this.since) as Lasting[])
      this.since[kind] = 0;
  }

  /**
   * @param seconds - since the last time
   * @param motion - of the player's car
   * @param hits - what it has run into since then
   */
  watch(seconds: number, motion: Motion, hits: readonly Hit[]): void {
    for (const [deed, left] of this.fading) {
      if (left > seconds) this.fading.set(deed, left - seconds);
      else {
        this.fading.delete(deed);
        this.active.delete(deed);
      }
    }
    const { velocity } = motion;
    const speed = Math.hypot(velocity.x, velocity.z);
    const { x, y, z } = motion.position;
    this.position.set(x, y, z);
    if (speed > 0.5)
      this.heading.set(velocity.x / speed, 0, velocity.z / speed);

    this.watchSpeed(seconds, speed * 3.6);
    this.keep(
      Offense.WrongWay,
      speed > MOVING && this.isAgainst(),
      this.options.wrongWayTime,
      seconds,
    );
    this.keep(
      Offense.Sidewalk,
      speed > MOVING && this.city.surfaceAt(x, z) === SurfaceKind.Sidewalk,
      this.options.sidewalkTime,
      seconds,
    );
    this.keep(
      Offense.NoLights,
      speed > MOVING && motion.unlit === true,
      this.options.lightsTime,
      seconds,
    );
    const broken = this.line.watch(
      x,
      z,
      this.heading,
      speed,
      this.options.stopSpeed / 3.6,
    );
    if (broken) this.commit({ kind: broken });
    for (const { kind, fault } of hits)
      if (fault)
        this.commit({ kind: kind === "car" ? Offense.Crash : Offense.Person });
  }

  /** Over at once */
  commit(deed: Deed): void {
    this.count += 1;
    this.active.add(deed);
    this.fading.set(deed, LINGER);
  }

  private watchSpeed(seconds: number, kmh: number): void {
    const now = this.city.noticeAt(this.position, this.heading)?.kmh;
    const { limitTime, speedMargin, speedTime } = this.options;
    if (now === undefined) this.limit = undefined;
    else if (!this.limit || now >= this.limit.kmh)
      this.limit = { kmh: now, lower: 0 };
    else {
      this.limit.lower += seconds;
      if (this.limit.lower > limitTime) this.limit = { kmh: now, lower: 0 };
    }
    const { limit } = this;
    const deed = this.keep(
      Offense.Speeding,
      limit !== undefined && kmh > limit.kmh + speedMargin,
      speedTime,
      seconds,
    );
    if (!deed || !limit) return;
    const over = (deed.topKmh ?? 0) - (deed.limitKmh ?? 0);
    if (kmh - limit.kmh <= over && deed.topKmh !== undefined) return;
    deed.topKmh = kmh;
    deed.limitKmh = limit.kmh;
  }

  /** On the side of those who come, or in their direction on the highway */
  private isAgainst(): boolean {
    const { position, heading, city } = this;
    const spot = city.streetAt(position, heading);
    if (spot) return !spot.junction && spot.right < -OVER_MIDDLE;
    return city.highway.isAgainst(position, heading);
  }

  /** @returns the deed, once it has lasted for long enough */
  private keep(
    kind: Lasting,
    happens: boolean,
    time: number,
    seconds: number,
  ): Deed | undefined {
    const known = this.lasting.get(kind);
    if (!happens) {
      this.since[kind] = 0;
      if (known) {
        this.lasting.delete(kind);
        this.active.delete(known);
      }
      return undefined;
    }
    this.since[kind] += seconds;
    if (known || this.since[kind] < time) return known;
    const deed: Deed = { kind };
    this.count += 1;
    this.lasting.set(kind, deed);
    this.active.add(deed);
    return deed;
  }
}
