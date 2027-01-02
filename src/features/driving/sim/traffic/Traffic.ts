import type RAPIER from "@dimforge/rapier3d-compat";
import { Quaternion, Vector3 } from "three";

import {
  Control,
  CROSSING,
  LightColor,
  type City,
} from "@/features/driving/sim/city";
import type { PoliceOptions } from "@/features/driving/sim/police/options";
import type { Hit } from "@/features/driving/sim/rules";
import type { Conditions } from "@/features/driving/sim/weather";
import { seededRandom } from "@/features/driving/sim/random";
import { SurfaceKind } from "@/features/driving/sim/surface";
import type { SignalOptions } from "@/features/driving/sim/turnSignals";

import {
  CAR,
  CAR_COLORS,
  CROSSING_RANGE,
  CROSSING_SPACE,
  FOOT_TIME,
  GAP_DETAIL,
  HORN,
  LANE_CHANGE,
  LAST_CHANCE,
  LEVEL,
  LINE_SPACE,
  PERSON_SPACE,
  PLAYER_RANGE,
  PULL_OVER,
  PURSUIT,
  U_TURN,
  ROLLING_STOP,
  ROOM,
  SLOW_BRAKE,
  SPARE_ROOM,
  THINK_STEPS,
} from "./constants";
import { Driver } from "./Driver";
import { chooseMove, highwaySpeed, lineOfEndingLane } from "./highwayDriving";
import { createFootpaths, type Crossing } from "./footpaths";
import type { DriverLevels } from "./levels";
import type { HighwayOptions, PeopleOptions, TrafficOptions } from "./options";
import type { RoadPoint, Spot } from "./Path";
import { People, type Arrival } from "./People";
import { changeLength, isLaneFree, laneBeside } from "./overtaking";
import { lanesBack, passesAt, routeTo, turnAround } from "./pursuit";
import { createRoads } from "./roads";
import { TrafficCar } from "./TrafficCar";
import { Population } from "./Population";
import { createStrips, measureStrips } from "./strips";
import { Turn, type Lane, type RoadUser, type Strip, type Way } from "./types";

/** Shared with the simulation: later changes to these objects count */
export type TrafficRules = Readonly<DriverLevels> & {
  traffic: Readonly<TrafficOptions>;
  highway: Readonly<HighwayOptions>;
  pedestrians: Readonly<PeopleOptions>;
  turnSignals: Readonly<SignalOptions>;
  police: Readonly<PoliceOptions>;
  conditions: Readonly<Conditions>;
};

/** What a driver has to keep away from, and how fast it gets away */
type Obstacle = {
  gap: number;
  speed: number;
  person?: boolean;
  /** Who drives it */
  user?: RoadUser;
};

/** A car seen from above is three circles in a row */
const CIRCLES = [-1.4, 0, 1.4];
const CIRCLE_RADIUS = 0.9;

/** Steps of this size never fall twice in the same place between 0 and 1 */
const GOLDEN = 0.618034;

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** Braking needed to stop in a distance (m/s2) */
const brakingFor = (speed: number, distance: number) =>
  speed ** 2 / (2 * Math.max(0.1, distance));

/** Zebra from the end of a way, where the next lane starts (m) */
const EXIT_CROSSING = CROSSING.gap + CROSSING.length + CROSSING_SPACE;

/** Cars and people in the city. They obey the rules, and mind the player */
export class Traffic {
  readonly cars: TrafficCar[] = [];
  readonly people: People;
  private readonly rapier: typeof RAPIER;
  private readonly rules: TrafficRules;
  private readonly world: RAPIER.World;
  private readonly city: City;
  private readonly lanes: Lane[];
  private readonly population: Population;
  private readonly random = seededRandom(7);
  private readonly playerBody: RAPIER.RigidBody;
  readonly player: RoadUser = {
    x: 0,
    y: 0,
    z: 0,
    heading: { x: 0, z: 1 },
    velocity: { x: 0, z: 0 },
  };
  private readonly nose = new Vector3();
  private readonly turn = new Quaternion();
  private steps = 0;
  private enabled = true;
  private hits: Hit[] = [];
  /** The player honks now */
  playerHonks = false;
  /** Other drivers use their horn */
  hornsEnabled = true;
  /** People on the streets, or nobody */
  peopleEnabled = true;

  /**
   * @param rapier - initialized Rapier module
   * @param world - physics world of the player's car
   * @param city - streets and traffic lights
   * @param playerBody - the player's car
   * @param rules - how many there are, and how they behave
   */
  constructor(
    rapier: typeof RAPIER,
    world: RAPIER.World,
    city: City,
    playerBody: RAPIER.RigidBody,
    rules: TrafficRules,
  ) {
    this.rapier = rapier;
    this.rules = rules;
    this.world = world;
    this.city = city;
    this.playerBody = playerBody;
    const { ways, crossings } = createFootpaths(city);
    const { strips, waysOut, waysIn } = createStrips(
      city.highway,
      city.approaches,
      crossings,
    );
    this.lanes = createRoads(city.approaches, crossings, waysOut, waysIn);
    measureStrips(strips);
    this.population = new Population(this.cars, this.lanes, strips, rules);
    this.fillRoads(city.spawn.position);
    this.people = new People(
      rules.pedestrians,
      ways,
      city,
      this.player,
      this.cars,
      this.arrivalsAt,
      this.random,
    );
  }

  /** As many cars and people as the rules ask for now */
  fill(): void {
    this.fillRoads(this.playerBody.translation());
    this.people.fill();
  }

  /** There may be fewer than asked for, when the roads are full */
  private fillRoads(player: Spot): void {
    const { cars, rules, population } = this;
    while (cars.length < population.wanted) {
      const car = new TrafficCar(
        this.rapier,
        this.world,
        this.lanes[0],
        this.random,
        CAR_COLORS.length,
        // Spread evenly: even a few cars have their share of every level
        new Driver(rules, (cars.length * GOLDEN + 0.5) % 1, this.random()),
        rules.traffic,
        () => rules.turnSignals.blinkTime,
      );
      population.count();
      const isPlaced = population.isCityFull
        ? population.toHighway(car, player)
        : population.toCity(car, player, ROOM.start);
      if (!isPlaced) {
        this.world.removeRigidBody(car.body);
        break;
      }
      car.body.setEnabled(this.enabled);
      cars.push(car);
    }
    for (const { body } of cars.splice(population.wanted))
      this.world.removeRigidBody(body);
    this.hirePolice();
  }

  /** Spread among all the cars, in the city and on the highway */
  private hirePolice(): void {
    const { cars } = this;
    const count = Math.min(cars.length, Math.round(this.rules.police.cars));
    const every = cars.length / Math.max(1, count);
    const chosen = new Set(
      Array.from({ length: count }, (_, index) => Math.floor(index * every)),
    );
    cars.forEach((car, index) => {
      car.police = chosen.has(index);
      car.driver.officer = car.police;
      if (!car.police) this.release(car);
    });
  }

  /** One car hands over the work of the police to another */
  relieve(old: TrafficCar, next: TrafficCar): void {
    this.release(old);
    for (const car of [old, next]) {
      car.police = car === next;
      car.driver.officer = car.police;
    }
  }

  /** Police cars that can do their work */
  get officers(): TrafficCar[] {
    if (!this.enabled) return [];
    return this.cars.filter(({ police, loose }) => police && !loose);
  }

  /** Sends a police car after somebody, with the siren on */
  chase(car: TrafficCar, target: RoadUser): void {
    car.duty = target;
    car.driver.hurry = this.rules.police.chaseSpeed;
  }

  /** Back to driving like anybody else */
  release(car: TrafficCar): void {
    car.duty = undefined;
    car.driver.hurry = 1;
  }

  /** @returns what the player has run into since the last time it was asked */
  takeHits(): Hit[] {
    const { hits, people } = this;
    for (; people.struck > 0; people.struck -= 1)
      hits.push({ kind: "person", fault: true });
    this.hits = [];
    return hits;
  }

  get carsEnabled(): boolean {
    return this.enabled;
  }

  /** Takes every car off the road, or puts them back */
  set carsEnabled(enabled: boolean) {
    if (enabled === this.enabled) return;
    this.enabled = enabled;
    for (const car of this.cars) car.body.setEnabled(enabled);
    if (enabled) this.makeRoom(this.playerBody.translation());
  }

  /** Nobody stands where the player's car is about to appear */
  makeRoom(spot: Spot): void {
    for (const car of this.cars)
      if (apart(car, spot) < ROOM.clear)
        this.population.toCity(car, spot, ROOM.away);
  }

  /**
   * Before the physics step
   * @param seconds - step length
   */
  drive(seconds: number): void {
    this.readPlayer();
    if (this.peopleEnabled) this.people.step(seconds);
    if (!this.enabled) return;
    this.steps += 1;
    this.population.count();
    this.cars.forEach((car, index) => {
      if ((index + this.steps) % THINK_STEPS === 0) {
        if (car.loose === undefined) this.think(car, seconds * THINK_STEPS);
        else this.recover(car);
      }
      car.drive(seconds, this.asideOf(car));
      this.changeLeg(car);
    });
  }

  /** After the physics step */
  settle(): void {
    if (!this.enabled) return;
    for (const car of this.cars) {
      if (apart(car, this.player) < 7 && this.touchesPlayer(car)) {
        if (car.loose === undefined) this.blame(car);
        car.crash();
      }
      car.settle();
    }
  }

  private readPlayer(): void {
    const { player, playerBody } = this;
    const { x, y, z } = playerBody.translation();
    const velocity = playerBody.linvel();
    this.nose
      .set(0, 0, 1)
      .applyQuaternion(this.turn.copy(playerBody.rotation()));
    const length = Math.hypot(this.nose.x, this.nose.z) || 1;
    Object.assign(player, { x, y, z });
    player.heading.x = this.nose.x / length;
    player.heading.z = this.nose.z / length;
    player.velocity.x = velocity.x;
    player.velocity.z = velocity.z;
  }

  /** Whoever drove towards the other one faster */
  private blame(car: TrafficCar): void {
    const { player } = this;
    const [x, z] = [car.x - player.x, car.z - player.z];
    const mine = player.velocity.x * x + player.velocity.z * z;
    const other = -(car.velocity.x * x + car.velocity.z * z);
    this.hits.push({ kind: "car", fault: mine > 0 && mine > other });
  }

  private touchesPlayer(car: TrafficCar): boolean {
    let touching = false;
    this.world.contactPair(
      car.body.collider(0),
      this.playerBody.collider(0),
      (manifold) => {
        for (let index = 0; index < manifold.numContacts(); index += 1)
          touching ||= manifold.contactDist(index) < 0.005;
      },
    );
    return touching;
  }

  /** Enters the next street once the center of the car gets there */
  private changeLeg(car: TrafficCar): void {
    const { leg, next } = car;
    if (car.holding && leg.kind !== "way" && leg !== car.holding.from)
      if (car.at > CAR.halfLength + 0.5) car.holding = undefined;
    if (car.at <= leg.path.length || !next) return;
    car.enter(next);
    if (next.kind === "way") {
      car.next = next.to;
      // Whoever is in a junction keeps others out of its way
      car.holding = next;
    } else if (next.kind === "lane") this.sendTo(car, next);
    else {
      car.next = next.onward;
      const exit = next.slip ? next : next.right;
      car.exits =
        exit?.slip === true &&
        exit.onward !== undefined &&
        // Those who already left the road do not go back
        ((next.slip && car.exits) || this.wantsExit(car, next, exit));
    }
  }

  private wantsExit(car: TrafficCar, strip: Strip, exit: Strip): boolean {
    const { duty } = car;
    if (!duty) return this.population.takesExit(exit);
    return passesAt(exit, duty) < passesAt(strip, duty) - 5;
  }

  /** Decides where a car goes after a lane */
  private sendTo(car: TrafficCar, lane: Lane): void {
    car.next = this.population.chooseWay(lane);
    car.forgetsSignal = this.random() < car.driver.habits.forgetSignals;
  }

  private think(car: TrafficCar, seconds: number): void {
    const { space, firmness } = this.rules.traffic;
    const { accelerate, brake, headway, lineHeadway, panic } = car.driver;
    const wanted = this.comfortableSpeed(car);
    const free = (car.speed / wanted) ** 4;
    /** Braking that just avoids everything ahead (m/s2) */
    let needed = 0;
    /** Distance a driver wants to something, compared with the real one */
    const closeness = (
      gap: number,
      speed: number,
      room: number,
      time: number,
    ) => {
      const closing =
        (car.speed * (car.speed - speed)) / (2 * Math.sqrt(accelerate * brake));
      const comfortable = room + Math.max(0, car.speed * time + closing);
      const rest = gap - room * SPARE_ROOM;
      needed = Math.max(
        needed,
        brakingFor(Math.max(0, car.speed - speed), rest),
      );
      return (comfortable / Math.max(0.1, gap)) ** 2;
    };
    let pressure = 0;
    const line = this.lineAhead(car, seconds);
    if (line !== undefined)
      pressure = closeness(line + 0.5, 0, LINE_SPACE, lineHeadway);
    const crossing = this.crossingAhead(car);
    if (crossing !== undefined)
      pressure = Math.max(
        pressure,
        closeness(crossing + 0.5, 0, LINE_SPACE, lineHeadway),
      );
    const obstacle = this.closer(this.obstacleAhead(car), this.movingIn(car));
    const target = this.targetAhead(car);
    if (target)
      pressure = Math.max(
        pressure,
        closeness(target.gap, target.speed, space, headway),
      );
    if (obstacle)
      pressure = Math.max(
        pressure,
        closeness(
          obstacle.gap,
          obstacle.speed,
          obstacle.person ? PERSON_SPACE : space,
          obstacle.person ? lineHeadway : headway,
        ),
      );
    // Surprises do not scare drivers into braking more than it takes
    const calm = Math.min(
      brake,
      SLOW_BRAKE.still + car.speed * SLOW_BRAKE.perSpeed,
    );
    const hardest = Math.min(panic, Math.max(calm, needed * firmness));
    const calmly = Math.max(-hardest, accelerate * (1 - free - pressure));
    const right = this.canPark(car)
      ? Math.min(calmly, -PULL_OVER.brake)
      : calmly;
    this.listen(car, obstacle);
    car.wanted = car.driver.decide(right, car.speed < 0.01, seconds);
    this.useHorn(car, obstacle, seconds);
    if (car.duty) this.pursue(car, car.duty);
    if (car.leg.kind !== "strip") {
      if (!car.pulled) this.overtake(car, obstacle, seconds);
      return;
    }
    this.changeStrip(car, car.leg, obstacle, seconds);
    if (!car.duty && !car.pulled) this.population.bringBack(car, this.player);
  }

  /** Takes the street that leads to somebody, or turns around */
  private pursue(car: TrafficCar, target: RoadUser): void {
    const { leg, at } = car;
    const { lanes } = this;
    if (leg.kind !== "lane" || car.changing) return;
    if (car.holding) {
      // Too late to choose another street
      const stop = car.speed ** 2 / (2 * PURSUIT.brake);
      if (car.holding.from !== leg || car.toEnd < stop + 2) return;
      car.holding = undefined;
    }
    const route = routeTo(lanes, leg, at, target);
    if (car.next?.kind === "way" && car.next.to.kind === "lane")
      if (car.next.to.whole) return;
    const turnsAt = at + U_TURN.lead;
    const isBehind =
      (target.x - car.x) * car.heading.x + (target.z - car.z) * car.heading.z <
      0;
    const back =
      leg.whole || !isBehind || turnsAt + U_TURN.room > leg.path.length
        ? []
        : lanesBack(lanes, leg, turnsAt);
    let least = route.distance - PURSUIT.worthTurning;
    let choice: (typeof back)[number] | undefined;
    for (const other of back) {
      const { distance } = routeTo(lanes, other.lane, other.at, target);
      if (distance >= least) continue;
      least = distance;
      choice = other;
    }
    if (choice) {
      const turn = turnAround(leg, turnsAt, choice.lane, choice.at);
      car.leg = turn.lane;
      car.next = turn.way;
    } else if (route.way) car.next = route.way;
  }

  /** Stopped by the police: also needs room to stand out of the way */
  private canPark(car: TrafficCar): boolean {
    if (!car.pulled) return false;
    const { leg, speed } = car;
    if (speed < 2) return leg.kind !== "way";
    const stop = speed ** 2 / (2 * PULL_OVER.brake) + 3;
    if (leg.kind === "lane") return car.at > CAR.axle * 2 && car.toEnd > stop;
    if (leg.kind === "way" || leg.slip || leg.ramp) return false;
    if (leg.right && !leg.right.slip) return false;
    return [0, stop / 2, stop].every((ahead) => this.hasShoulder(car, ahead));
  }

  /** @returns whether the asphalt is wide enough to stand beside the lane */
  private hasShoulder(car: TrafficCar, ahead: number): boolean {
    const { x, z } = car.leg.path.at(car.at + ahead);
    const heading = car.leg.path.headingAt(car.at + ahead);
    const right = PULL_OVER.shoulder + CAR.halfWidth;
    return (
      this.city.surfaceAt(x - heading.z * right, z + heading.x * right) ===
      SurfaceKind.Asphalt
    );
  }

  /** How far to the right of its lane a car should be (m) */
  private asideOf(car: TrafficCar): number {
    const { leg } = car;
    if (leg.kind === "strip") {
      const stops = car.pulled ? this.canPark(car) : this.stopsBehind(car);
      return stops ? PULL_OVER.shoulder : 0;
    }
    if (!car.pulled || leg.kind === "way") return 0;
    // The left lane of an avenue has another one on its right
    const beside = laneBeside(leg);
    if (!beside) return PULL_OVER.kerb;
    const { heading } = leg.approach;
    const [own, other] = [leg.path.at(0), beside.path.at(0)];
    const right = (own.x - other.x) * heading.z - (own.z - other.z) * heading.x;
    return right > 0 ? 0 : PULL_OVER.kerb;
  }

  /** On the shoulder too, behind somebody who stands there */
  private stopsBehind(car: TrafficCar): boolean {
    const { duty } = car;
    return (
      duty !== undefined &&
      Math.hypot(duty.velocity.x, duty.velocity.z) < 1.5 &&
      apart(car, duty) < PURSUIT.follow / 2 &&
      this.hasShoulder(car, 0)
    );
  }

  /** The police stay behind who they follow, and stop next to who stands */
  private targetAhead(car: TrafficCar): Obstacle | undefined {
    const { duty, heading, leg } = car;
    if (!duty || Math.abs(duty.y - car.y) > LEVEL) return undefined;
    const { velocity } = duty;
    const [x, z] = [duty.x - car.x, duty.z - car.z];
    const along = x * heading.x + z * heading.z;
    const aside = Math.abs(x * heading.z - z * heading.x);
    const speed = velocity.x * heading.x + velocity.z * heading.z;
    const isSlow = Math.hypot(velocity.x, velocity.z) < 1.5;
    if (isSlow && Math.hypot(x, z) < PURSUIT.arrived)
      return { gap: 1, speed: 0 };
    const reach = leg.kind === "strip" ? PURSUIT.follow : PURSUIT.followInTown;
    if (along < CAR.halfLength || along > reach || speed < -1) return undefined;
    if (aside > 5 + along * PURSUIT.bend) return undefined;
    return {
      gap: Math.max(1, along - CAR.halfLength * 2 - PURSUIT.behind),
      speed: Math.max(0, speed),
    };
  }

  /** Changes lane on an avenue when somebody is in the way */
  private overtake(
    car: TrafficCar,
    obstacle: Obstacle | undefined,
    seconds: number,
  ): void {
    const { leg, speed, driver } = car;
    if (leg.kind !== "lane" || car.changing || car.holding) return;
    // A piece of a lane has nobody beside
    const lane = leg.whole ? undefined : laneBeside(leg);
    if (!lane) return;
    const length = changeLength(car);
    const limit = (leg.approach.street.limitKmh / 3.6) * driver.haste;
    const wants =
      obstacle !== undefined &&
      !obstacle.person &&
      speed > LANE_CHANGE.slowest &&
      obstacle.gap < speed * 3 + 6 &&
      limit - obstacle.speed > driver.habits.overtake &&
      car.at > CAR.halfLength &&
      car.at + CAR.axle + length + LANE_CHANGE.rest < leg.path.length &&
      isLaneFree(
        car,
        lane,
        [this.player, ...this.cars.filter((other) => other !== car)],
        obstacle,
      );
    if (!wants) {
      car.wish = undefined;
      return;
    }
    const time = (car.wish?.time ?? 0) + seconds;
    car.wish = { lane, time };
    if (!car.forgetsSignal && time < LANE_CHANGE.signal) return;
    car.changeLane(lane, this.population.chooseWay(lane), length);
  }

  /** Changes lane on the highway: to get in, to pass and to go back right */
  private changeStrip(
    car: TrafficCar,
    strip: Strip,
    obstacle: Obstacle | undefined,
    seconds: number,
  ): void {
    if (car.changing) return;
    const move = chooseMove(
      car,
      strip,
      [this.player, ...this.cars.filter((other) => other !== car)],
      obstacle,
      this.rules.highway.keepRight,
    );
    if (!move) {
      car.wish = undefined;
      return;
    }
    const time = (car.wish?.time ?? 0) + seconds;
    car.wish = { lane: move.lane, time };
    if (!car.forgetsSignal && time < LANE_CHANGE.signal) return;
    car.changeLane(move.lane, move.lane.onward, move.length);
  }

  /** Speed limit, or less when a turn comes */
  private comfortableSpeed(car: TrafficCar): number {
    const { leg, next } = car;
    if (leg.kind === "strip") return highwaySpeed(car, leg);
    const { cornering, turnBrake, haste } = car.driver;
    const turning = ({ radius }: Way) => Math.sqrt(cornering * radius);
    const limit = (road: Lane | Strip) => (road.limitKmh / 3.6) * haste;
    if (leg.kind === "way")
      return Math.min(turning(leg), limit(leg.from), limit(leg.to));
    const before = (speed: number) =>
      Math.sqrt(
        speed ** 2 + 2 * turnBrake * Math.max(0, leg.path.length - car.at),
      );
    const turn = next?.kind === "way" ? before(turning(next)) : Infinity;
    return Math.min(limit(leg), turn);
  }

  /** @returns distance to the stop line when the car may not cross it */
  private lineAhead(car: TrafficCar, seconds: number): number | undefined {
    const { leg, next, toEnd } = car;
    if (leg.kind === "strip") {
      car.waited = car.speed < 1 ? car.waited + seconds : 0;
      const red = car.duty ? undefined : this.redLineAfter(leg, toEnd);
      return red ?? (car.changing ? undefined : lineOfEndingLane(car, leg));
    }
    if (leg.kind === "way" || next?.kind !== "way" || toEnd < -0.5)
      return undefined;
    const near = toEnd < 1.5 && car.speed < 0.2;
    car.waited = near ? car.waited + seconds : 0;

    const light = this.city.lightFor(leg.approach);
    if (car.holding === next) {
      const mustStop = light && light !== LightColor.Green;
      const { reaction, amberBrake } = car.driver.habits;
      // Road left once the foot is on the brake
      const rest = toEnd - car.speed * (reaction + FOOT_TIME);
      const tooLate =
        rest < -LINE_SPACE / 2 || brakingFor(car.speed, rest) > amberBrake;
      if (!mustStop || tooLate || car.goesAnyway || car.duty) return undefined;
      car.holding = undefined;
    } else if (
      toEnd < car.speed * 3 + 4 &&
      this.mayEnter(car, leg, next, light)
    ) {
      car.holding = next;
      car.goesAnyway = light === LightColor.Amber;
      return undefined;
    }
    return Math.max(0, toEnd);
  }

  /** Drivers who come to the city see its traffic light from far away */
  private redLineAfter({ onward }: Strip, toEnd: number): number | undefined {
    if (onward?.kind !== "lane") return undefined;
    const light = this.city.lightFor(onward.approach);
    return light && light !== LightColor.Green
      ? toEnd + onward.path.length
      : undefined;
  }

  /** @returns distance to a crossing where somebody has to pass first */
  private crossingAhead(car: TrafficCar): number | undefined {
    if (!this.peopleEnabled) return undefined;
    const { leg, next, toEnd, speed } = car;
    if (leg.kind === "strip") return undefined;
    const stops: Array<{ crossing?: Crossing; distance: number }> = [];
    if (leg.kind === "lane") {
      stops.push({ crossing: leg.crossings.end, distance: toEnd });
      if (next?.kind === "way" && car.holding === next)
        stops.push({
          crossing: next.to.crossings.start,
          distance: toEnd + next.path.length - EXIT_CROSSING,
        });
    } else
      stops.push({
        crossing: leg.to.crossings.start,
        distance: toEnd - EXIT_CROSSING,
      });
    const stop = stops.find(
      ({ crossing, distance }) =>
        crossing !== undefined &&
        distance > -1 &&
        distance < CROSSING_RANGE &&
        brakingFor(speed, distance) < 5 &&
        this.people.blocks(
          crossing,
          car.spotAhead(distance + CAR.halfLength + CROSSING.length / 2 + 1),
        ),
    );
    return stop && Math.max(0, stop.distance);
  }

  /** Cars that are going to drive over a crossing */
  private readonly arrivalsAt = (crossing: Crossing): Arrival[] =>
    this.enabled
      ? this.cars.flatMap(({ leg, holding, toEnd, speed }) => {
          const way = leg.kind === "way" ? leg : holding;
          if (leg.kind === "lane" && leg.crossings.end === crossing)
            return [{ distance: toEnd, speed }];
          if (way?.to.crossings.start !== crossing || leg === way.to) return [];
          const rest = leg === way ? 0 : way.path.length;
          return [{ distance: toEnd + rest - EXIT_CROSSING, speed }];
        })
      : [];

  private mayEnter(
    car: TrafficCar,
    lane: Lane,
    way: Way,
    light: LightColor | undefined,
  ): boolean {
    if (car.duty) return this.mayForce(car, way);
    if (
      light &&
      light !== LightColor.Green &&
      !this.turnsAtAmber(car, way, light)
    )
      return false;
    const { stopTime } = car.driver;
    if (lane.approach.control === Control.Stop) {
      if (stopTime > 0 && car.waited < stopTime) return false;
      if (car.speed > ROLLING_STOP) return false;
    }
    return (
      !this.cars.some(({ holding }) => holding && way.conflicts.has(holding)) &&
      this.hasRoom(car, way) &&
      !this.mustYield(car, way) &&
      !this.playerCrosses(car, way)
    );
  }

  /** With the siren on no light counts, only who is in the way */
  private mayForce(car: TrafficCar, way: Way): boolean {
    return (
      car.speed < PURSUIT.careful &&
      !this.cars.some(({ holding }) => holding && way.conflicts.has(holding)) &&
      this.hasRoom(car, way) &&
      !this.cars.some(
        (other) =>
          other !== car &&
          other !== car.duty &&
          this.crosses(other, car, way, PURSUIT.looks),
      ) &&
      (car.duty === this.player || !this.playerCrosses(car, way))
    );
  }

  /** After waiting for others all the green time: now they have to stop */
  private turnsAtAmber(car: TrafficCar, way: Way, light: LightColor): boolean {
    const { hesitation, reaction } = car.driver.habits;
    return (
      light === LightColor.Amber &&
      way.turn === Turn.Left &&
      car.waited > LAST_CHANCE.waited &&
      hesitation + reaction < LAST_CHANCE.slowest
    );
  }

  /** Nobody enters a junction without space to leave it */
  private hasRoom(car: TrafficCar, { to }: Way): boolean {
    const { space } = this.rules.traffic;
    let taken = 0;
    let free = to.path.length;
    for (const other of this.cars) {
      if (other === car) continue;
      const { leg } = other;
      if (leg === to || (leg.kind === "lane" && leg.whole === to)) {
        if (other.speed < 2) free = Math.min(free, other.at - CAR.halfLength);
      } else if (other.holding?.to === to) taken += 1;
    }
    return free > (taken + 1) * (CAR.halfLength * 2 + space);
  }

  /** Somebody with priority is about to arrive */
  private mustYield({ driver }: TrafficCar, way: Way): boolean {
    return this.cars.some((other) => {
      const { leg, next, toEnd, speed } = other;
      if (leg.kind !== "lane" || next?.kind !== "way") return false;
      if (next.rank >= way.rank || !way.conflicts.has(next)) return false;
      const light = this.city.lightFor(leg.approach);
      if (light && light !== LightColor.Green) return false;
      // Standing for long at a free line: that driver is letting others go
      if (speed < 1) return toEnd < 3 && other.waited < 2;
      return toEnd < speed * driver.yieldTime;
    });
  }

  private playerCrosses(car: TrafficCar, way: Way): boolean {
    const moving =
      Math.hypot(this.player.velocity.x, this.player.velocity.z) > 1;
    const { yieldTime } = car.driver;
    const seconds = moving ? (way.rank > 0 ? yieldTime : 1.5) : 0;
    return this.crosses(this.player, car, way, seconds);
  }

  /** @returns whether somebody gets to a way soon, if it goes on like now */
  private crosses(
    user: RoadUser,
    car: TrafficCar,
    way: Way,
    seconds: number,
  ): boolean {
    const { velocity, heading } = user;
    const [x, z] = [user.x - car.x, user.z - car.z];
    const behind =
      x * car.heading.x + z * car.heading.z < 0 &&
      heading.x * car.heading.x + heading.z * car.heading.z > 0.7;
    if (behind || Math.hypot(x, z) > PLAYER_RANGE) return false;
    for (let time = 0; time <= seconds; time += 0.3) {
      const spot = {
        x: user.x + velocity.x * time,
        z: user.z + velocity.z * time,
      };
      if (way.path.samples.some((sample) => apart(sample, spot) < 2.4))
        return true;
    }
    return false;
  }

  private closer(one: Obstacle | undefined, other: Obstacle | undefined) {
    if (!one || !other) return one ?? other;
    return one.gap <= other.gap ? one : other;
  }

  /** Somebody on the way into this lane, seen before it is in front */
  private movingIn(car: TrafficCar): Obstacle | undefined {
    let found: Obstacle | undefined;
    for (const other of this.cars) {
      if (other === car || other.leg !== car.leg || !other.changing) continue;
      const ahead = other.at - car.at;
      // Side by side, braking would only make both wait for each other
      if (ahead < CAR.halfLength) continue;
      const gap = Math.max(0.1, ahead - CAR.halfLength * 2);
      if (!found || gap < found.gap)
        found = { gap, speed: other.speed, user: other };
    }
    return found;
  }

  /** Closest thing in the way, whoever it is */
  private obstacleAhead(car: TrafficCar): Obstacle | undefined {
    const horizon = CAR.halfLength + 8 + car.speed * 4;
    const users: RoadUser[] = [this.player, ...this.cars].filter(
      (other) => other !== car && apart(car, other) < horizon + 4,
    );
    const walkers = this.peopleEnabled
      ? this.people.walkers.filter(
          (walker) => walker.onRoad && apart(car, walker) < horizon,
        )
      : [];
    if (users.length === 0 && walkers.length === 0) return undefined;
    const reach = CIRCLE_RADIUS + CAR.halfWidth;
    const meets = ({ x, y, z, heading }: RoadUser, spot: RoadPoint) =>
      Math.abs(y - spot.y) < LEVEL &&
      CIRCLES.some(
        (along) =>
          Math.hypot(
            x + heading.x * along - spot.x,
            z + heading.z * along - spot.z,
          ) < reach,
      );
    const steps = (a: Spot, b: Spot) => apart(a, b) < CAR.halfWidth + 0.5;
    /** Found somewhere in the last meter: looks closer, or cars would jerk */
    const gapTo = (ahead: number, hits: (spot: RoadPoint) => boolean) => {
      let [free, taken] = [Math.max(CAR.halfLength, ahead - 1), ahead];
      while (taken - free > GAP_DETAIL) {
        const middle = (free + taken) / 2;
        if (hits(car.spotAhead(middle))) taken = middle;
        else free = middle;
      }
      return taken - CAR.halfLength;
    };
    for (let ahead = CAR.halfLength; ahead < horizon; ahead += 1) {
      const spot = car.spotAhead(ahead);
      for (const user of users) {
        if (!meets(user, spot)) continue;
        const { velocity } = user;
        const beyond = car.spotAhead(ahead + 1);
        const speed =
          velocity.x * (beyond.x - spot.x) + velocity.z * (beyond.z - spot.z);
        return {
          gap: gapTo(ahead, (place) => meets(user, place)),
          speed: Math.max(0, speed),
          user,
        };
      }
      const person = walkers.find((walker) => steps(walker, spot));
      if (person)
        return {
          gap: gapTo(ahead, (place) => steps(person, place)),
          speed: 0,
          person: true,
        };
    }
    return undefined;
  }

  /** Somebody behind honks: whoever dreams at a free road goes */
  private listen(car: TrafficCar, obstacle: Obstacle | undefined): void {
    const { user } = obstacle ?? {};
    if (car.horn.on && user instanceof TrafficCar) user.driver.hearHorn();
    if (!this.playerHonks) return;
    const { player } = this;
    const [x, z] = [car.x - player.x, car.z - player.z];
    const along = x * player.heading.x + z * player.heading.z;
    const aside = Math.abs(x * player.heading.z - z * player.heading.x);
    if (along > 0 && along < HORN.heard && aside < CAR.halfWidth * 2)
      car.driver.hearHorn();
  }

  /** Honks at who scares it, or does not go. The police have a siren */
  private useHorn(
    car: TrafficCar,
    obstacle: Obstacle | undefined,
    seconds: number,
  ): void {
    const { horn, speed, driver } = car;
    if (!this.hornsEnabled || car.police || car.pulled) {
      horn.forget();
      return;
    }
    const user = obstacle?.user;
    const closing = obstacle ? Math.max(0, speed - obstacle.speed) : 0;
    horn.step(
      {
        blocked:
          user !== undefined &&
          speed < HORN.still &&
          Math.hypot(user.velocity.x, user.velocity.z) < HORN.still &&
          (obstacle?.gap ?? Infinity) < HORN.reach &&
          !this.hasReason(car, user),
        scared:
          user !== undefined &&
          speed > HORN.scareSpeed &&
          brakingFor(closing, obstacle?.gap ?? Infinity) >
            this.rules.traffic.scare,
      },
      driver.patience,
      seconds,
    );
  }

  /** @returns whether anybody would stand still where that one does */
  private hasReason(car: TrafficCar, user: RoadUser): boolean {
    if (user instanceof TrafficCar)
      return user.loose === undefined && !user.driver.hesitates;
    const { leg, toEnd } = car;
    if (this.cars.some(({ duty }) => duty === user)) return true;
    const isQueue = this.cars.some((other) => {
      const [x, z] = [other.x - user.x, other.z - user.z];
      const along = x * user.heading.x + z * user.heading.z;
      const aside = Math.abs(x * user.heading.z - z * user.heading.x);
      return (
        other !== car &&
        along > 0 &&
        along < HORN.queue &&
        aside < CAR.halfWidth * 2 &&
        other.speed < HORN.still * 2
      );
    });
    if (isQueue) return true;
    if (leg.kind === "strip")
      return this.redLineAfter(leg, toEnd) !== undefined;
    if (leg.kind === "way") return false;
    const light = this.city.lightFor(leg.approach);
    if (light && light !== LightColor.Green) return true;
    const { end } = leg.crossings;
    return (
      this.peopleEnabled && end !== undefined && this.people.blocks(end, user)
    );
  }

  /** After a hit: goes on if it can, or leaves once the player is away */
  private recover(car: TrafficCar): void {
    const { loose = 0 } = car;
    const { crashCalm, crashLeave, crashDistance } = this.rules.traffic;
    car.horn.forget();
    if (loose > crashCalm && car.canGoOn()) car.attach();
    else if (loose > crashLeave && apart(car, this.player) > crashDistance)
      if (car.leg.kind === "strip") this.population.toHighway(car, this.player);
      else this.population.toCity(car, this.player, crashDistance);
  }
}
