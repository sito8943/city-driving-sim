import { SIGNAL, SIGNAL_CYCLE } from "./constants";
import { LightColor, type Axis } from "./types";

const phaseOf = (axis: Axis, seconds: number): number => {
  const turn = axis === "z" ? 0 : SIGNAL_CYCLE / 2;
  return (((seconds - turn) % SIGNAL_CYCLE) + SIGNAL_CYCLE) % SIGNAL_CYCLE;
};

/**
 * @param axis - direction of travel the light controls
 * @param seconds - city clock plus the offset of the junction
 * @returns time a red light still lasts, or 0 when it is not red
 */
export const redTimeLeft = (axis: Axis, seconds: number): number => {
  const phase = phaseOf(axis, seconds);
  return phase < SIGNAL.green + SIGNAL.amber ? 0 : SIGNAL_CYCLE - phase;
};

/**
 * Color of a traffic light. Both directions are red for a moment between turns
 * @param axis - direction of travel it controls
 * @param seconds - city clock plus the offset of the junction
 */
export const lightAt = (axis: Axis, seconds: number): LightColor => {
  const phase = phaseOf(axis, seconds);
  if (phase < SIGNAL.green) return LightColor.Green;
  return phase < SIGNAL.green + SIGNAL.amber
    ? LightColor.Amber
    : LightColor.Red;
};
