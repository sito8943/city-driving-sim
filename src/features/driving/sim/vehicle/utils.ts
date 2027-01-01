import { DriveLayout } from "./types";

/**
 * Share of the engine torque sent to the front axle
 * @param layout - driven axles
 * @returns 0 to 1
 */
export const frontDriveShare = (layout: DriveLayout): number => {
  if (layout === DriveLayout.Front) return 1;
  return layout === DriveLayout.Rear ? 0 : 0.45;
};

export const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

/**
 * Moves a value towards a target without passing it
 * @param value - current value
 * @param target - wanted value
 * @param step - largest change
 * @returns the new value
 */
export const approach = (value: number, target: number, step: number): number =>
  value + clamp(target - value, -step, step);
