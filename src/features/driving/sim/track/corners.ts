import { ROAD_WIDTH, SAMPLE_STEP } from "./constants";
import type { Corner, CornerSign, TrackSample } from "./types";

const GRAVITY = 9.81;
/** Bends gentler than this need no sign (m) */
const WIDEST_RADIUS = 90;
/** Shorter bends are noise in the center line (m) */
const SHORTEST = 12;
/** Side force a calm driver uses, well under the 0.92 g the tires hold */
const ADVISED_G = 0.7;
/** Half the span used to measure the radius (samples) */
const SPAN = 5;
/** Bends to the same side closer than this read as one (m) */
const JOIN_GAP = 30;

/**
 * @param samples - center line of a closed lap
 * @returns signed curvature at each sample (1/m), positive to the left
 */
const curvatures = (samples: readonly TrackSample[]): number[] => {
  const at = (index: number) =>
    samples[(index + samples.length) % samples.length].left;
  return samples.map((_, index) => {
    const before = at(index - SPAN);
    const after = at(index + SPAN);
    const turn = Math.atan2(
      before.z * after.x - before.x * after.z,
      before.x * after.x + before.z * after.z,
    );
    return turn / (2 * SPAN * SAMPLE_STEP);
  });
};

const advisedSpeed = (radius: number): number => {
  const limit = Math.sqrt(ADVISED_G * GRAVITY * radius) * 3.6;
  return Math.floor(limit / 10) * 10;
};

/**
 * Finds the bends of a closed lap that deserve a sign. The lap must start on a
 * straight.
 * @param samples - center line
 * @returns bends in driving order
 */
export const findCorners = (samples: readonly TrackSample[]): Corner[] => {
  const bends = curvatures(samples);
  const corners: Corner[] = [];
  let start = 0;
  while (start < bends.length) {
    const side = Math.sign(bends[start]);
    let end = start;
    let sharpest = 0;
    while (end < bends.length && bends[end] * side > 1 / WIDEST_RADIUS) {
      sharpest = Math.max(sharpest, bends[end] * side);
      end += 1;
    }
    if ((end - start) * SAMPLE_STEP >= SHORTEST) {
      const radius = 1 / sharpest;
      const toLeft = side > 0;
      const last = corners.at(-1);
      const joins =
        last?.toLeft === toLeft && (start - last.end) * SAMPLE_STEP < JOIN_GAP;
      if (joins) {
        last.end = end;
        last.radius = Math.min(last.radius, radius);
        last.advisedKmh = advisedSpeed(last.radius);
      } else
        corners.push({
          start,
          end,
          toLeft,
          radius,
          advisedKmh: advisedSpeed(radius),
        });
    }
    start = Math.max(end, start + 1);
  }
  return corners;
};

/** Distance a driver can read a sign from (m) */
const READABLE = 40;

/** Where a sign stands: meters before the bend, and right of the center line */
const SIGN_AHEAD = 70;
const SIGN_AHEAD_MIN = 25;
const SIGN_OFFSET = ROAD_WIDTH / 2 + 2.5;

/**
 * Places one sign before each bend. When two bends are close it stands at the
 * end of the first one, so they are never mixed up.
 * @param samples - center line
 * @param corners - bends in driving order
 */
export const placeSigns = (
  samples: readonly TrackSample[],
  corners: readonly Corner[],
): CornerSign[] =>
  corners.map(({ start, end, toLeft, advisedKmh }, index) => {
    const previousEnd = corners[index - 1]?.end ?? 0;
    const wanted = Math.min(
      Math.max(start - SIGN_AHEAD / SAMPLE_STEP, previousEnd - 10),
      start - SIGN_AHEAD_MIN / SAMPLE_STEP,
    );
    const spot = Math.max(0, Math.round(wanted));
    const { point, left } = samples[spot];
    return {
      x: point.x - left.x * SIGN_OFFSET,
      z: point.z - left.z * SIGN_OFFSET,
      yaw: Math.atan2(left.z, -left.x),
      toLeft,
      advisedKmh,
      from: spot - READABLE / SAMPLE_STEP,
      to: end,
    };
  });
