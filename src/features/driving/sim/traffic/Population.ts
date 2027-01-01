import { seededRandom } from "@/features/driving/sim/random";

import { ATTEMPTS, CITY_RETURN, CITY_SPARE, PLACES, ROOM } from "./constants";
import type { HighwayOptions, TrafficOptions } from "./options";
import type { Spot } from "./Path";
import { highwaySpeed } from "./highwayDriving";
import type { TrafficCar } from "./TrafficCar";
import type { Lane, Strip, Way } from "./types";

type Rules = {
  traffic: Readonly<TrafficOptions>;
  highway: Readonly<HighwayOptions>;
};

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** @returns whether it leaves the city */
const isOut = ({ to }: Way) => to.kind === "strip";

/** How many cars there are in the city and on the highway, and where */
export class Population {
  private readonly cars: readonly TrafficCar[];
  private readonly lanes: readonly Lane[];
  /** In right lanes, without the ramps and the ends of a lane */
  private readonly places: ReadonlyArray<{
    strip: Strip;
    at: number;
    spot: Spot;
  }>;
  private readonly rules: Rules;
  private readonly random = seededRandom(11);
  /** Cars on the streets of the city */
  private inCity = 0;

  constructor(
    cars: readonly TrafficCar[],
    lanes: readonly Lane[],
    strips: readonly Strip[],
    rules: Rules,
  ) {
    this.cars = cars;
    this.lanes = lanes;
    this.places = strips
      .filter(
        ({ ramp, slip, opens, rest, path, right }) =>
          !ramp &&
          !slip &&
          opens === 0 &&
          rest > path.length &&
          path.length > 40 &&
          // The left lane is only to pass
          (!right || right.slip),
      )
      .flatMap((strip) =>
        Array.from(
          { length: Math.floor(strip.path.length / PLACES.every) },
          (_, index) => {
            const at = (index + 0.5) * PLACES.every;
            return { strip, at, spot: strip.path.at(at) };
          },
        ),
      );
    this.rules = rules;
  }

  get wanted(): number {
    return this.rules.traffic.cars + this.rules.highway.cars;
  }

  /** Call every step, before the questions below */
  count(): void {
    this.inCity = this.cars.filter(({ leg }) => leg.kind !== "strip").length;
  }

  /** @returns whether the city has more cars than it should */
  get isCityFull(): boolean {
    return this.inCity >= this.rules.traffic.cars;
  }

  /** Where a car can go after a lane: nobody leaves an empty city */
  chooseWay({ ways }: Lane): Way {
    const { traffic, highway } = this.rules;
    const spare = this.inCity - traffic.cars;
    let open = ways;
    if (highway.cars === 0 || spare < -CITY_SPARE)
      open = ways.filter((way) => !isOut(way));
    else if (spare > CITY_SPARE) open = ways.filter(isOut);
    const choice = open.length > 0 ? open : ways;
    return choice[Math.floor(this.random() * choice.length)];
  }

  /** @param exit - slip lane that leaves the highway */
  takesExit(exit: Strip): boolean {
    const { exits } = this.rules.highway;
    const need = this.isCityFull ? 0.2 : 2;
    return this.random() < exits * (exit.toCity ? need : 1);
  }

  /** Cars far from the player go to where there is somebody to see them */
  bringBack(car: TrafficCar, player: Spot): void {
    if (apart(car, player) < this.rules.highway.far) return;
    if (this.isCityFull) this.toHighway(car, player);
    else this.toCity(car, player, CITY_RETURN, true);
  }

  /**
   * Puts a car on a free stretch of street, away from a spot
   * @param hidden - only in narrow streets, which cannot be seen from far away
   * @returns false when there is no room: the car stays where it was
   */
  toCity(
    car: TrafficCar,
    from: Spot,
    distance: number,
    hidden = false,
  ): boolean {
    for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
      const lane = this.pick(this.lanes);
      if (hidden && lane.approach.street.lanes > 1) continue;
      const at = 5 + this.random() * (lane.path.length - 12);
      const spot = lane.path.at(at);
      if (apart(spot, from) <= distance) continue;
      if (!this.isFree(car, spot, ROOM.apart)) continue;
      car.place(lane, at, this.chooseWay(lane));
      return true;
    }
    return false;
  }

  /** Puts a car on the highway, already driving, near enough to be met */
  toHighway(car: TrafficCar, player: Spot): boolean {
    const { near, far } = this.rules.highway;
    const inReach = this.places.filter(({ spot }) => {
      const distance = apart(spot, player);
      return distance >= near && distance <= far;
    });
    const first = Math.floor(this.random() * inReach.length);
    const place = [...inReach.slice(first), ...inReach.slice(0, first)].find(
      ({ strip, at, spot }) => {
        const { x, z } = strip.path.headingAt(at);
        return this.cars.every(
          (other) =>
            other === car ||
            apart(other, spot) > PLACES.apart ||
            // On the other side of the wall
            other.heading.x * x + other.heading.z * z < 0,
        );
      },
    );
    if (!place) return false;
    const { strip, at } = place;
    car.place(strip, at, strip.onward);
    car.speed = highwaySpeed(car, strip) * 0.9;
    return true;
  }

  private pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.random() * list.length)];
  }

  private isFree(car: TrafficCar, spot: Spot, room: number): boolean {
    return this.cars.every(
      (other) => other === car || apart(other, spot) > room,
    );
  }
}
