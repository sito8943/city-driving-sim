import type { LightOptions } from "./options";
import { LightColor, type Axis } from "./types";

type Times = Readonly<LightOptions>;

/** @returns time until a light does the same again (s) */
export const cycleOf = ({ green, amber, allRed }: Times): number =>
  2 * (green + amber + allRed);

const phaseOf = (axis: Axis, seconds: number, times: Times): number => {
  const cycle = cycleOf(times);
  const turn = axis === "z" ? 0 : cycle / 2;
  return (((seconds - turn) % cycle) + cycle) % cycle;
};

/**
 * @param axis - direction of travel the light controls
 * @param seconds - city clock plus the offset of the junction
 * @param times - how long each color lasts
 * @returns time a red light still lasts, or 0 when it is not red
 */
export const redTimeLeft = (
  axis: Axis,
  seconds: number,
  times: Times,
): number => {
  const phase = phaseOf(axis, seconds, times);
  return phase < times.green + times.amber ? 0 : cycleOf(times) - phase;
};

/**
 * Color of a traffic light. Both directions are red for a moment between turns
 * @param axis - direction of travel it controls
 * @param seconds - city clock plus the offset of the junction
 * @param times - how long each color lasts
 */
export const lightAt = (
  axis: Axis,
  seconds: number,
  times: Times,
): LightColor => {
  const phase = phaseOf(axis, seconds, times);
  if (phase < times.green) return LightColor.Green;
  return phase < times.green + times.amber ? LightColor.Amber : LightColor.Red;
};
