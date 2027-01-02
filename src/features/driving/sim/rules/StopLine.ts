import {
  Control,
  LightColor,
  type Approach,
  type City,
} from "@/features/driving/sim/city";

import { Offense } from "./types";

/** From the middle of the car to its front (m) */
const NOSE = 2.05;

/** A stop counts from this far before the line (m) */
const BEFORE = 14;

/** What the driver has done so far at the line ahead */
type Arrival = {
  approach: Approach;
  /** Slowest it has been here (m/s) */
  slowest: number;
  /** Light when the front went over the line, if it did */
  light: LightColor | undefined;
  over: boolean;
};

/** Watches the line in front of a junction, and how the car goes over it */
export class StopLine {
  private readonly city: City;
  private arrival: Arrival | undefined;

  constructor(city: City) {
    this.city = city;
  }

  /**
   * @param x - middle of the car
   * @param z - middle of the car
   * @param heading - where it moves to, unit vector
   * @param speed - (m/s)
   * @param stopSpeed - slower than this is a full stop (m/s)
   * @returns rule broken at this moment
   */
  watch(
    x: number,
    z: number,
    heading: { x: number; z: number },
    speed: number,
    stopSpeed: number,
  ): Offense | undefined {
    const last = this.arrival;
    if (last && this.distanceTo(last.approach, x, z) <= 0) {
      this.arrival = undefined;
      // Somewhere else, or turned around: it never went over the line
      if (!this.isBeside(last.approach, x, z)) return undefined;
      if (last.light === LightColor.Red) return Offense.RedLight;
      const isStop = last.approach.control === Control.Stop;
      return isStop && last.slowest > stopSpeed ? Offense.StopSign : undefined;
    }
    const approach = this.city.approaches.find((one) => {
      const distance = this.distanceTo(one, x, z);
      return (
        one.control !== undefined &&
        distance > 0 &&
        distance < BEFORE &&
        one.heading.x * heading.x + one.heading.z * heading.z > 0.5 &&
        this.isBeside(one, x, z)
      );
    });
    if (!approach) {
      // A car that stands still has no direction
      if (speed > 1) this.arrival = undefined;
      else if (last) last.slowest = Math.min(last.slowest, speed);
      return undefined;
    }
    const arrival =
      last?.approach === approach
        ? last
        : { approach, slowest: speed, light: undefined, over: false };
    arrival.slowest = Math.min(arrival.slowest, speed);
    const over = this.distanceTo(approach, x, z) < NOSE;
    if (over && !arrival.over) arrival.light = this.city.lightFor(approach);
    arrival.over = over;
    if (!over) arrival.light = undefined;
    this.arrival = arrival;
    return undefined;
  }

  /** From the middle of the car to the line (m) */
  private distanceTo(
    { stop, heading }: Pick<Approach, "stop" | "heading">,
    x: number,
    z: number,
  ): number {
    return (stop.x - x) * heading.x + (stop.z - z) * heading.z;
  }

  private isBeside(
    { stop, heading, street }: Approach,
    x: number,
    z: number,
  ): boolean {
    const aside = (x - stop.x) * heading.z - (z - stop.z) * heading.x;
    const along = this.distanceTo({ stop, heading }, x, z);
    return Math.abs(aside) <= street.half && Math.abs(along) < BEFORE;
  }
}
