import { CAR, LANE_CHANGE } from "./constants";
import type { TrafficCar } from "./TrafficCar";
import type { Lane, RoadUser } from "./types";

/** @returns the other lane of an avenue, in the same direction */
export const laneBeside = (lane: Lane): Lane | undefined =>
  lane.junction.lanes.find(
    (other) => other !== lane && other.approach === lane.approach,
  );

/** @returns road needed to change lane without a jerk (m) */
export const changeLength = ({ speed, driver }: TrafficCar): number =>
  Math.max(
    LANE_CHANGE.shortest,
    (speed * LANE_CHANGE.time) / Math.sqrt(driver.habits.cornering),
  );

/**
 * @param car - that would like to change
 * @param lane - where it would go
 * @param users - everybody else, also the player
 * @param ahead - car in front, in its own lane
 * @returns whether it fits there and gets on faster
 */
export const isLaneFree = (
  car: TrafficCar,
  lane: Lane,
  users: readonly RoadUser[],
  ahead: { gap: number; speed: number },
): boolean => {
  const { heading } = lane.approach;
  const start = lane.path.at(0);
  const { overtakeGap } = car.driver.habits;
  return users.every(({ x, z, velocity }) => {
    const [dx, dz] = [x - start.x, z - start.z];
    const aside = Math.abs(dx * heading.z - dz * heading.x);
    if (aside > LANE_CHANGE.width) return true;
    const distance = dx * heading.x + dz * heading.z - car.at;
    const gap = Math.abs(distance) - CAR.halfLength * 2;
    const speed = velocity.x * heading.x + velocity.z * heading.z;
    if (distance < 0)
      return (
        gap >
        LANE_CHANGE.space + Math.max(0, speed - car.speed + 2) * overtakeGap
      );
    return (
      gap > LANE_CHANGE.space + Math.max(0, car.speed - speed) * overtakeGap &&
      (gap > ahead.gap + LANE_CHANGE.better || speed > ahead.speed + 2)
    );
  });
};
