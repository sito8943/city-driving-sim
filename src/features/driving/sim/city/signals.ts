import { SIGNAL, SIGNAL_CYCLE } from "./constants";
import { LightColor, type Axis } from "./types";

/**
 * Color of a traffic light. Both directions are red for a moment between turns
 * @param axis - direction of travel it controls
 * @param seconds - city clock plus the offset of the junction
 */
export const lightAt = (axis: Axis, seconds: number): LightColor => {
  const turn = axis === "z" ? 0 : SIGNAL_CYCLE / 2;
  const phase =
    (((seconds - turn) % SIGNAL_CYCLE) + SIGNAL_CYCLE) % SIGNAL_CYCLE;
  if (phase < SIGNAL.green) return LightColor.Green;
  return phase < SIGNAL.green + SIGNAL.amber
    ? LightColor.Amber
    : LightColor.Red;
};
