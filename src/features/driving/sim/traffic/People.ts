import type { City } from "@/features/driving/sim/city";

import { CAR, THINK_STEPS, WALKER } from "./constants";
import type { Crossing, Footway } from "./footpaths";
import type { Spot } from "./Path";
import type { RoadUser } from "./types";
import type { PeopleOptions } from "./options";
import { Walker } from "./Walker";

/** Car that may reach a crossing: how far it is, and how fast (m, m/s) */
export type Arrival = { distance: number; speed: number };

const toCar = ({ x, z, heading }: RoadUser, spot: Spot) => {
  const [dx, dz] = [spot.x - x, spot.z - z];
  return {
    along: dx * heading.x + dz * heading.z,
    // Left of the heading is (z, -x)
    left: dx * heading.z - dz * heading.x,
  };
};

const isOver = (car: RoadUser, spot: Spot, margin: number): boolean => {
  const { along, left } = toCar(car, spot);
  return (
    Math.abs(along) < CAR.halfLength + margin &&
    Math.abs(left) < CAR.halfWidth + margin
  );
};

/** People on the sidewalks. They wait for lights, and for cars to stop */
export class People {
  readonly walkers: Walker[] = [];
  private readonly sidewalks: readonly Footway[];
  private readonly options: Readonly<PeopleOptions>;
  private readonly city: City;
  private readonly player: RoadUser;
  private readonly random: () => number;
  /** Cars on their way to a crossing */
  private readonly arrivals: (crossing: Crossing) => Arrival[];
  private readonly cars: readonly RoadUser[];
  private readonly going: boolean[] = [];
  private steps = 0;
  /** People the player has run over, until somebody asks */
  struck = 0;

  constructor(
    options: Readonly<PeopleOptions>,
    ways: readonly Footway[],
    city: City,
    player: RoadUser,
    cars: readonly RoadUser[],
    arrivals: (crossing: Crossing) => Arrival[],
    random: () => number,
  ) {
    this.options = options;
    this.city = city;
    this.player = player;
    this.cars = cars;
    this.arrivals = arrivals;
    this.random = random;
    this.sidewalks = ways.filter(({ crossing }) => !crossing);
    this.fill();
  }

  /** As many people as the options ask for */
  fill(): void {
    const { walkers, going, sidewalks, random, options } = this;
    while (walkers.length < options.people) {
      const way = sidewalks[Math.floor(random() * sidewalks.length)];
      walkers.push(new Walker(way, random, options));
    }
    for (const walker of walkers.splice(options.people))
      walker.way.crossing?.walkers.delete(walker);
    going.length = Math.min(going.length, walkers.length);
    while (going.length < walkers.length) going.push(true);
  }

  /** @param seconds - step length */
  step(seconds: number): void {
    this.steps += 1;
    this.walkers.forEach((walker, index) => {
      if ((index + this.steps) % THINK_STEPS === 0)
        this.going[index] = this.think(walker, seconds * THINK_STEPS);
      this.meetPlayer(walker);
      walker.move(seconds, this.going[index]);
      if (walker.at >= walker.length) this.chooseWay(walker);
    });
  }

  /**
   * @param crossing - ahead of a car
   * @param spot - where the car would drive over it
   * @returns whether the driver has to let somebody pass
   */
  blocks(crossing: Crossing, spot: Spot): boolean {
    const hasLight = this.city.lightFor(crossing.approach) !== undefined;
    for (const walker of crossing.walkers) {
      if (walker.down > 0) return true;
      if (walker.waiting) {
        if (!hasLight) return true;
        continue;
      }
      const beyond = walker.spotAhead(1);
      const ahead =
        (spot.x - walker.x) * (beyond.x - walker.x) +
        (spot.z - walker.z) * (beyond.z - walker.z);
      // Still has to pass in front of the car
      if (ahead > -1.6) return true;
    }
    return false;
  }

  /** @returns whether the person walks on */
  private think(walker: Walker, seconds: number): boolean {
    if (walker.down > 0 || walker.escape.time > 0) return false;
    const { crossing } = walker.way;
    if (crossing && walker.waiting) {
      if (!this.isSafe(crossing, walker)) return false;
      walker.waiting = false;
    }
    if (this.seesDanger(walker)) return false;

    const ahead = walker.spotAhead(0.9);
    const inTheWay = [this.player, ...this.cars].some(
      (car) =>
        Math.abs(car.x - walker.x) < 5 &&
        Math.abs(car.z - walker.z) < 5 &&
        isOver(car, ahead, WALKER.radius),
    );
    walker.blocked = inTheWay ? walker.blocked + seconds : 0;
    if (walker.blocked > this.options.patience) walker.turnAround();
    return !inTheWay;
  }

  private isSafe(crossing: Crossing, walker: Walker): boolean {
    const time = walker.length / walker.pace;
    const { approach } = crossing;
    if (this.city.lightFor(approach) && this.city.redTimeFor(approach) < time)
      return false;
    return (
      !this.arrivals(crossing).some(({ distance, speed }) => {
        if (speed < WALKER.crawling || distance < -CAR.halfLength) return false;
        // Cannot stop in time
        return speed ** 2 / (2 * Math.max(0.1, distance)) > WALKER.trust;
      }) && !this.playerComes(crossing, walker)
    );
  }

  /** People do not trust the player to stop, only a car that slows down */
  private playerComes(crossing: Crossing, walker: Walker): boolean {
    const { player } = this;
    const { velocity } = player;
    const speed = Math.hypot(velocity.x, velocity.z);
    const { path } = walker.way;
    const onIt = path.samples.some((spot) => isOver(player, spot, 0.6));
    if (onIt) return true;
    if (speed < WALKER.crawling) return false;
    // On a red light a driver is expected to stop, unless it is too late
    const hasLight = this.city.lightFor(crossing.approach) !== undefined;
    const seconds = hasLight ? Math.min(4, speed / 7 + 0.5) : 4;
    for (let time = 0; time <= seconds; time += 0.2) {
      const spot = {
        x: player.x + velocity.x * time,
        z: player.z + velocity.z * time,
      };
      if (
        path.samples.some(
          (sample) => Math.hypot(sample.x - spot.x, sample.z - spot.z) < 2.2,
        )
      )
        return true;
    }
    return false;
  }

  /** Stops before the player's path, or jumps out of it */
  private seesDanger(walker: Walker): boolean {
    const { player } = this;
    const { velocity } = player;
    const speed = Math.hypot(velocity.x, velocity.z);
    const distance = Math.hypot(player.x - walker.x, player.z - walker.z);
    if (
      speed < WALKER.crawling ||
      distance > speed * this.options.lookAhead + 4
    )
      return false;
    const [ux, uz] = [velocity.x / speed, velocity.z / speed];
    const aside = (spot: Spot) =>
      (spot.x - player.x) * uz - (spot.z - player.z) * ux;
    const comesCloser =
      (walker.x - player.x) * ux + (walker.z - player.z) * uz > 0;
    if (!comesCloser) return false;
    const reach = CAR.halfWidth + WALKER.radius + 0.35;
    const now = aside(walker);
    if (Math.abs(now) < reach) {
      // The shortest way out of the car's path
      const side = now >= 0 ? 1 : -1;
      Object.assign(walker.escape, {
        time: (reach - Math.abs(now) + 0.4) / this.options.run,
        x: uz * side,
        z: -ux * side,
      });
      return true;
    }
    return Math.abs(aside(walker.spotAhead(1.2))) < reach;
  }

  /** The player's car touches somebody */
  private meetPlayer(walker: Walker): void {
    const { player } = this;
    if (Math.abs(player.x - walker.x) + Math.abs(player.z - walker.z) > 5)
      return;
    if (!isOver(player, walker, WALKER.radius)) return;
    const { velocity } = player;
    const speed = Math.hypot(velocity.x, velocity.z);
    if (walker.down > 0) {
      // Nobody gets up under a car
      walker.down = Math.max(walker.down, 1);
      return;
    }
    if (speed > WALKER.crawling) {
      walker.knockDown(velocity);
      this.struck += 1;
      return;
    }
    const { left } = toCar(player, walker);
    const out = (left >= 0 ? 1 : -1) * (CAR.halfWidth + WALKER.radius) - left;
    walker.x += player.heading.z * out;
    walker.z -= player.heading.x * out;
  }

  private chooseWay(walker: Walker): void {
    const { way, forward } = walker;
    way.crossing?.walkers.delete(walker);
    const node = way.ends[forward ? 1 : 0];
    const others = node.ways.filter((other) => other !== way);
    const crossing = others.find((other) => other.crossing);
    const next =
      crossing && this.random() < this.options.crossChance
        ? crossing
        : others[Math.floor(this.random() * others.length)];
    walker.way = next;
    walker.forward = next.ends[0] === node;
    walker.at = 0;
    walker.waiting = !!next.crossing;
    next.crossing?.walkers.add(walker);
  }
}
