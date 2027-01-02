import { MathUtils, Vector3 } from "three";

import type { WeatherOptions } from "./options";

const HOURS = 24;

type SunOptions = Pick<WeatherOptions, "noon" | "sunHeight" | "sunDirection">;

/**
 * Path of the sun on a day as long as its night
 * @param hour - of the day
 * @param options - when and where it is highest
 * @param target - gets the result
 * @returns direction of the sun, unit vector. Under the horizon at night
 */
export const sunAt = (
  hour: number,
  { noon, sunHeight, sunDirection }: Readonly<SunOptions>,
  target = new Vector3(),
): Vector3 => {
  const turn = ((hour - noon) / HOURS) * Math.PI * 2;
  const height = MathUtils.degToRad(sunHeight);
  const direction = MathUtils.degToRad(sunDirection);
  const [high, flat] = [Math.cos(turn), -Math.sin(turn)];
  const [sin, cos] = [Math.sin(direction), Math.cos(direction)];
  // Highest point, and a quarter of a turn from it: where the sun rises
  return target.set(
    high * Math.cos(height) * sin - flat * cos,
    high * Math.sin(height),
    high * Math.cos(height) * cos + flat * sin,
  );
};

/** @returns angle over the horizon (degrees) */
export const heightOf = ({ y }: Readonly<Vector3>): number =>
  MathUtils.radToDeg(Math.asin(MathUtils.clamp(y, -1, 1)));
