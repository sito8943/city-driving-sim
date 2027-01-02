import type {
  RoadUser,
  Traffic,
  TrafficCar,
} from "@/features/driving/sim/traffic";

import type { PoliceOptions } from "./options";
import type { Sight } from "./Sight";

/** From farther than this nobody can tell which car is which (m) */
const TOO_FAR = 450;

/** A car that takes over drives this far from the player (m) */
const PLACE = { nearest: 90, farthest: 750 } as const;

const apart = (a: RoadUser, b: RoadUser) => Math.hypot(a.x - b.x, a.z - b.z);

/** Sees to it that the player meets the police now and then, wherever it drives */
export class Beat {
  private readonly traffic: Traffic;
  private readonly sight: Sight;
  private readonly options: Readonly<PoliceOptions>;
  /** Time without a police car in view (s) */
  private alone = 0;

  constructor(
    traffic: Traffic,
    sight: Sight,
    options: Readonly<PoliceOptions>,
  ) {
    this.traffic = traffic;
    this.sight = sight;
    this.options = options;
  }

  reset(): void {
    this.alone = 0;
  }

  /** @param seconds - since the last time */
  step(seconds: number): void {
    const { officers, player } = this.traffic;
    const { sight, meetTime } = this.options;
    const isMet = officers.some((officer) =>
      this.sight.sees(player, officer, sight),
    );
    this.alone = isMet ? 0 : this.alone + seconds;
    if (this.alone < meetTime) return;
    this.alone = 0;
    this.takeOver();
  }

  /**
   * The police car farthest away becomes a normal car, and one that the player
   * cannot see, but is about to meet, becomes a police car
   */
  private takeOver(): void {
    const { traffic } = this;
    const { cars, officers, player } = traffic;
    const away = (car: TrafficCar) => apart(car, player);
    const isHidden = (car: TrafficCar) =>
      away(car) > TOO_FAR || !this.sight.sees(player, car, TOO_FAR);
    const [old] = officers
      .filter((car) => !car.duty && isHidden(car))
      .sort((a, b) => away(b) - away(a));
    if (!old) return;
    const [next] = cars
      .filter(
        (car) =>
          !car.police &&
          !car.pulled &&
          car.loose === undefined &&
          away(car) > PLACE.nearest &&
          away(car) < Math.min(PLACE.farthest, away(old)) &&
          isHidden(car),
      )
      .sort((a, b) => this.timeTo(a) - this.timeTo(b));
    if (next) traffic.relieve(old, next);
  }

  /** Distance to the player. Who drives away from it counts as farther */
  private timeTo(car: TrafficCar): number {
    const { player } = this.traffic;
    const distance = apart(car, player);
    const x = (player.x - car.x) / distance;
    const z = (player.z - car.z) / distance;
    const closing =
      (car.velocity.x - player.velocity.x) * x +
      (car.velocity.z - player.velocity.z) * z;
    return closing > 1 ? distance : distance + PLACE.farthest;
  }
}
