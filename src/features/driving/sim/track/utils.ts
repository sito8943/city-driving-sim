import { HILL, SPEED_BUMPS } from "./constants";
import type { Ramp } from "./types";

export const RAMPS: readonly Ramp[] = [HILL, ...SPEED_BUMPS];

/**
 * Side view of a ramp, from the near foot to the far foot
 * @param ramp - ramp to outline
 * @returns [z, y] points relative to the ramp center
 */
export const rampProfile = ({
  slope,
  top,
  height,
}: Ramp): Array<[number, number]> => {
  const half = top / 2;
  return [
    [-half - slope, 0],
    [-half, height],
    [half, height],
    [half + slope, 0],
  ];
};
