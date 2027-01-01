import { Vector3 } from "three";

import { WHEELBASE, type DrivingSim } from "@/features/driving/sim";

import { driveUntil, pedals } from "./simHarness";

/** Steps between seeing and pressing a key, about 0.15 s */
const REACTION_STEPS = 18;

/** Distance from the path where the driver stops tapping (m) */
const RUNNING_WIDE = 1.2;
/** Only in fast bends (m/s): in town that would be far too much steering */
const FAST = 10;

export type DriveReport = {
  seconds: number;
  /** Farthest the car got from its path (m) */
  worstError: number;
};

/**
 * Follows a path the way a person does on a keyboard: full key or nothing,
 * reacting late, braking before corners.
 * @param sim - simulation, with the car at the start of the path
 * @param path - points about 1 m apart
 * @param cornering - sideways acceleration the driver aims for (m/s2)
 * @param topSpeed - speed on straights (m/s)
 * @returns time and accuracy
 */
export const followPath = (
  sim: DrivingSim,
  path: readonly Vector3[],
  cornering: number,
  topSpeed: number,
): DriveReport => {
  const at = (index: number) => path[Math.min(path.length - 1, index)];
  const limits = path.map((point, index) => {
    const before = point.clone().sub(at(Math.max(0, index - 5)));
    const after = at(index + 5)
      .clone()
      .sub(point);
    const bend =
      before.lengthSq() && after.lengthSq() ? before.angleTo(after) : 0;
    return Math.min(
      topSpeed,
      Math.sqrt((cornering * 5) / Math.max(bend, 1e-4)),
    );
  });
  const { carPose, vehicle } = sim;
  const input = pedals();
  const delayed: number[] = [];
  const nose = new Vector3();
  let near = 0;
  let worstError = 0;

  const seconds = driveUntil(
    sim,
    input,
    () => {
      const { position } = carPose;
      while (
        near < path.length - 1 &&
        at(near + 1).distanceTo(position) <= at(near).distanceTo(position)
      )
        near += 1;
      worstError = Math.max(
        worstError,
        Math.hypot(at(near).x - position.x, at(near).z - position.z),
      );

      const speed = Math.max(0, vehicle.forwardSpeed);
      const aim = at(near + Math.round(4 + speed * 0.55))
        .clone()
        .sub(position);
      nose.set(0, 0, 1).applyQuaternion(carPose.rotation);
      const side = nose.z * aim.x - nose.x * aim.z;
      const wanted = Math.atan((2 * WHEELBASE * side) / aim.lengthSq());
      const offset = Math.hypot(
        at(near).x - position.x,
        at(near).z - position.z,
      );
      // Taps to hold the line, but keeps the key down when running wide
      const keepTurning =
        Math.abs(wanted) > 0.012 &&
        ((offset > RUNNING_WIDE && speed > FAST) ||
          wanted * (wanted - vehicle.steerAngle) > 0);
      delayed.push(keepTurning ? Math.sign(wanted) : 0);
      input.steer =
        delayed.length > REACTION_STEPS ? (delayed.shift() ?? 0) : 0;

      let target = topSpeed;
      for (let ahead = 0; ahead < 90; ahead += 3)
        target = Math.min(
          target,
          Math.sqrt(
            limits[Math.min(path.length - 1, near + ahead)] ** 2 + 10 * ahead,
          ),
        );
      input.throttle = speed < target - 0.5 ? 0.8 : speed < target ? 0.25 : 0;
      input.brake = speed > target + 0.7 ? 0.7 : 0;
      return near >= path.length - 6;
    },
    200,
  );
  return { seconds, worstError };
};
