import { MathUtils } from "three";

import type { Weather } from "@/features/driving/sim";

/**
 * Street lamps and windows light up early in the evening, and in bad weather
 * they help a little
 * @returns how much the lamps of a town shine, 0 to 1
 */
export const nightOf = ({ dark, air }: Weather): number =>
  Math.max(
    MathUtils.smoothstep(dark, 0.05, 0.6),
    0.08 * Math.max(air.rain, air.fog),
  );
