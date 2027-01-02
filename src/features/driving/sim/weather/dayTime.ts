import { MathUtils } from "three";

import type { WeatherOptions } from "./options";
import { heightOf, sunAt } from "./sun";
import { DayTime } from "./types";

/** The sun is low under this angle over the horizon (degrees) */
const LOW_SUN = 12;

/** @returns hour when a time of day begins, for whoever chooses it */
export const hourOf = (
  time: DayTime,
  options: Readonly<WeatherOptions>,
): number => options[`${time}Hour`];

/** @returns time of day at some hour, after the height of the sun */
export const timeAt = (
  hour: number,
  options: Readonly<WeatherOptions>,
): DayTime => {
  const height = heightOf(sunAt(hour, options));
  if (height < -options.twilight / 2) return DayTime.Night;
  if (height > Math.min(LOW_SUN, options.sunHeight / 2)) return DayTime.Day;
  const sinceNoon = MathUtils.euclideanModulo(hour - options.noon, 24);
  return sinceNoon < 12 ? DayTime.Dusk : DayTime.Dawn;
};
