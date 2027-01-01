import { CAR, HIGHWAY_LANES, LANE_CHANGE, LEVEL } from "./constants";
import { changeLength } from "./overtaking";
import type { Spot } from "./Path";
import { roadAfter } from "./strips";
import type { TrafficCar } from "./TrafficCar";
import type { Road, RoadUser, Strip } from "./types";

type User = RoadUser & { leg?: Road };

/** What a driver finds in the lane beside */
type Beside = {
  /** Nobody has to brake if the car goes there */
  free: boolean;
  /** First car ahead in it */
  gap: number;
  speed: number;
};

/** Place on a strip, also on the roads before and after it */
const locate = (strip: Strip, distance: number): { road: Road; at: number } => {
  let road: Road = strip;
  let at = distance;
  while (at < 0 && road.kind === "strip" && road.before) {
    road = road.before;
    at += road.path.length;
  }
  while (at > road.path.length) {
    const next = roadAfter(road);
    if (!next) break;
    at -= road.path.length;
    road = next;
  }
  return { road, at };
};

/** The same place, measured along the lane beside */
const placeBeside = (car: TrafficCar, lane: Strip): number =>
  (car.at * lane.path.length) / car.leg.path.length;

/** @returns how far ahead somebody is along a lane, or undefined outside it */
const distanceAlong = (
  lane: Strip,
  at: number,
  nose: Spot,
  from: Spot,
  user: User,
): number | undefined => {
  let ahead = (user.x - from.x) * nose.x + (user.z - from.z) * nose.z;
  let aside = Infinity;
  let height = Infinity;
  // Closer every time, since roads bend little
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { road, at: place } = locate(lane, at + ahead);
    const spot = road.path.at(place);
    const heading = road.path.headingAt(place);
    const [dx, dz] = [user.x - spot.x, user.z - spot.z];
    ahead += dx * heading.x + dz * heading.z;
    aside = Math.abs(dx * heading.z - dz * heading.x);
    height = Math.abs(user.y - spot.y);
  }
  const isThere = aside < LANE_CHANGE.width || user.leg === lane;
  return isThere && height < LEVEL ? ahead : undefined;
};

const lookBeside = (
  car: TrafficCar,
  lane: Strip,
  users: readonly User[],
): Beside => {
  const at = placeBeside(car, lane);
  const { overtakeGap, headway } = car.driver.habits;
  const { space } = LANE_CHANGE;
  const { cutIn, brake, firmBrake, range, patience } = HIGHWAY_LANES;
  // Who waits for long gets in with less room
  const hurry = Math.min(1, car.waited / patience);
  const found: Beside = { free: true, gap: Infinity, speed: Infinity };
  for (const user of users) {
    if (Math.hypot(user.x - car.x, user.z - car.z) > range) continue;
    const distance = distanceAlong(lane, at, car.heading, car, user);
    if (distance === undefined) continue;
    const gap = Math.abs(distance) - CAR.halfLength * 2;
    const speed =
      user.velocity.x * car.heading.x + user.velocity.z * car.heading.z;
    const behind = distance < 0;
    const closing = Math.max(0, behind ? speed - car.speed : car.speed - speed);
    const needed =
      space +
      Math.max(0, behind ? speed : car.speed) * cutIn * headway +
      closing * overtakeGap * (1 - hurry * 0.8) +
      closing ** 2 / (2 * (brake + hurry * (firmBrake - brake)));
    if (gap < needed) found.free = false;
    if (!behind && gap < found.gap) Object.assign(found, { gap, speed });
  }
  return found;
};

/** @returns road left in this lane, from the front bumper (m) */
export const roadLeft = (car: TrafficCar, strip: Strip): number =>
  car.toEnd + strip.rest;

/**
 * @returns distance to the place where a driver waits for room to leave a lane
 * that ends, once it has to brake for it
 */
export const lineOfEndingLane = (
  car: TrafficCar,
  strip: Strip,
): number | undefined => {
  const line = Math.max(0, roadLeft(car, strip) - HIGHWAY_LANES.lastPlace);
  const braking = car.speed ** 2 / (2 * Math.max(0.1, line));
  // It speeds up to join the others, and only then minds the end
  return braking > car.driver.brake * HIGHWAY_LANES.late || line < 2
    ? line
    : undefined;
};

export type Move = { lane: Strip; length: number; urgent: boolean };

/**
 * Lane a driver on the highway would like to go to now
 * @param car - on a strip
 * @param strip - its lane
 * @param users - everybody else, also the player
 * @param ahead - closest car in front, in its own lane
 * @param keepRight - returns to the right when it is free for this long (s)
 */
export const chooseMove = (
  car: TrafficCar,
  strip: Strip,
  users: readonly User[],
  ahead: { gap: number; speed: number } | undefined,
  keepRight: number,
): Move | undefined => {
  const { driver, speed } = car;
  const { left, right } = strip;
  const length = changeLength(car);
  const fits = (lane: Strip, road: number, urgent = false): Move | undefined =>
    placeBeside(car, lane) >= lane.opens &&
    car.at + CAR.axle + length + LANE_CHANGE.rest < road &&
    lookBeside(car, lane, users).free
      ? { lane, length, urgent }
      : undefined;

  const end = strip.path.length + strip.rest;
  if (end - car.at < HIGHWAY_LANES.leaveEarly) {
    const other = [left, right].find((lane) => lane && lane.rest > strip.rest);
    return other && fits(other, end, true);
  }
  const exit = right?.slip && right.onward ? right : undefined;
  if (car.exits && exit) return fits(exit, strip.path.length, true);
  if (strip.slip)
    return car.exits || !left ? undefined : fits(left, strip.path.length, true);
  if (speed < LANE_CHANGE.slowest) return undefined;

  const wanted = (strip.limitKmh / 3.6) * driver.haste;
  if (left && left.rest >= strip.rest && car.at >= left.opens) {
    const slowed =
      ahead !== undefined &&
      ahead.gap < speed * HIGHWAY_LANES.seesSlow + 6 &&
      wanted - ahead.speed > driver.habits.overtake;
    // Makes room for those who get in
    const joining =
      !exit &&
      right?.slip === true &&
      users.some(
        ({ leg, x, z }) =>
          leg === right &&
          (x - car.x) * car.heading.x + (z - car.z) * car.heading.z > -10 &&
          Math.hypot(x - car.x, z - car.z) < speed * 3,
      );
    if (slowed || joining) {
      const beside = lookBeside(car, left, users);
      const better =
        ahead === undefined ||
        beside.gap > ahead.gap + LANE_CHANGE.better ||
        beside.speed > ahead.speed + 2;
      return beside.free && better
        ? { lane: left, length, urgent: false }
        : undefined;
    }
  }
  if (!right || right.slip || right.rest < strip.rest) return undefined;
  if (car.sinceChange < HIGHWAY_LANES.stay) return undefined;
  const beside = lookBeside(car, right, users);
  const clear = beside.gap > speed * keepRight || beside.speed > wanted - 0.5;
  return beside.free && clear
    ? { lane: right, length, urgent: false }
    : undefined;
};

/** @returns speed for the limits and the bends ahead (m/s) */
export const highwaySpeed = (car: TrafficCar, strip: Strip): number => {
  const { cornering, turnBrake, haste } = car.driver;
  const allowed = (road: Road): number => {
    const bend =
      road.kind === "way"
        ? Infinity
        : road.kind === "strip"
          ? road.radius
          : Infinity;
    const limit = road.kind === "way" ? Infinity : road.limitKmh;
    return Math.min((limit / 3.6) * haste, Math.sqrt(cornering * bend));
  };
  let fastest = allowed(strip);
  let distance = strip.path.length - car.at;
  let road = roadAfter(strip);
  while (road && distance < car.speed ** 2 / (2 * turnBrake)) {
    fastest = Math.min(
      fastest,
      Math.sqrt(allowed(road) ** 2 + 2 * turnBrake * Math.max(0, distance)),
    );
    distance += road.path.length;
    road = roadAfter(road);
  }
  return fastest;
};
