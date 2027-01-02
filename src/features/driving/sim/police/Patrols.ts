import {
  DriverLevel,
  type Traffic,
  type TrafficCar,
} from "@/features/driving/sim/traffic";

import type { PoliceOptions } from "./options";
import type { Sight } from "./Sight";

/** Faster than this share of the limit is reckless */
const TOO_FAST = 1.15;

/** From here the driver in front sees the lights and stops (m) */
const NOTICED = 40;

/** They give up when it takes longer than this, or when they cannot go on (s) */
const PATIENCE = { whole: 60, blocked: 12 } as const;

/** On the highway there is a wall between both directions */
const isReachable = (officer: TrafficCar, { leg, heading }: TrafficCar) => {
  const isOut = officer.leg.kind === "strip";
  if (isOut !== (leg.kind === "strip")) return false;
  const { x, z } = officer.heading;
  return !isOut || x * heading.x + z * heading.z > 0.3;
};

type Case = {
  suspect: TrafficCar;
  time: number;
  standing: number;
  blocked: number;
};

/** The police stop other reckless drivers while the player behaves */
export class Patrols {
  private readonly traffic: Traffic;
  private readonly sight: Sight;
  private readonly options: Readonly<PoliceOptions>;
  private readonly cases = new Map<TrafficCar, Case>();
  /** Drivers who have been fined */
  fined = 0;

  constructor(
    traffic: Traffic,
    sight: Sight,
    options: Readonly<PoliceOptions>,
  ) {
    this.traffic = traffic;
    this.sight = sight;
    this.options = options;
  }

  /** Leaves everything: there is something more important */
  drop(officer: TrafficCar): void {
    const open = this.cases.get(officer);
    if (!open) return;
    open.suspect.pulled = false;
    this.cases.delete(officer);
    this.traffic.release(officer);
  }

  dropAll(): void {
    for (const officer of this.cases.keys()) this.drop(officer);
  }

  /** @param seconds - since the last time */
  step(seconds: number): void {
    const { officers, cars } = this.traffic;
    for (const officer of this.cases.keys())
      if (!officers.includes(officer)) this.drop(officer);
    for (const officer of officers) {
      const open = this.cases.get(officer);
      if (open) this.follow(officer, open, seconds);
      else if (!officer.duty) this.look(officer, cars);
    }
  }

  private look(officer: TrafficCar, cars: readonly TrafficCar[]): void {
    const { sight, mirrorSight } = this.options;
    const suspect = cars.find(
      (car) =>
        this.isReckless(car) &&
        isReachable(officer, car) &&
        ![...this.cases.values()].some((open) => open.suspect === car) &&
        this.sight.sees(officer, car, sight, mirrorSight),
    );
    if (!suspect) return;
    this.cases.set(officer, {
      suspect,
      time: 0,
      standing: 0,
      blocked: 0,
    });
    this.traffic.chase(officer, suspect);
  }

  private isReckless({ driver, leg, speed, loose }: TrafficCar): boolean {
    if (driver.level !== DriverLevel.Reckless || loose !== undefined)
      return false;
    const { limitKmh } = leg.kind === "way" ? leg.from : leg;
    return speed * 3.6 > limitKmh * TOO_FAST;
  }

  private follow(officer: TrafficCar, open: Case, seconds: number): void {
    const { suspect } = open;
    const { ticketTime, goodTime, catchDistance } = this.options;
    open.time += seconds;
    const away = Math.hypot(suspect.x - officer.x, suspect.z - officer.z);
    if (away < NOTICED && !suspect.pulled) {
      suspect.pulled = true;
      suspect.driver.calm = goodTime;
    }
    const isThere =
      suspect.pulled &&
      suspect.speed < 0.1 &&
      officer.speed < 0.5 &&
      away < catchDistance;
    if (isThere) open.standing += seconds;
    else if (officer.speed < 0.5) open.blocked += seconds;
    const isDone = open.standing > ticketTime;
    if (isDone) this.fined += 1;
    const givesUp =
      open.time > PATIENCE.whole ||
      open.blocked > PATIENCE.blocked ||
      suspect.loose !== undefined;
    if (isDone || givesUp) this.drop(officer);
  }
}
