import { number, stockOf, type OptionValues } from "@/shared/lib/options";

/** Day, night, rain and fog */
export const WEATHER_OPTIONS = {
  /**
   * Real minutes that a whole day and night last. 24: each second is a minute
   * of the game. 1440: as in real life. 0 stops the clock
   */
  dayMinutes: number(24, 0, 1440),
  /** Hour when each time of day begins */
  dawnHour: number(8.4, 0, 24),
  dayHour: number(13, 0, 24),
  duskHour: number(19.7, 0, 24),
  nightHour: number(22.5, 0, 24),
  /** Hour when the sun is highest. It rises 6 h before and sets 6 h after */
  noon: number(14, 0, 24),
  /** Height of the sun then, and where it is seen from above (degrees) */
  sunHeight: number(57, 5, 90),
  sunDirection: number(-125, -360, 360),
  /** Night is complete with the sun this far under the horizon (degrees) */
  twilight: number(9, 1, 30),
  /** Which clouds: another number is another sky, always the same one */
  cloudSeed: number(7, 0, 1_000_000),
  /** Wind up there (m/s), and where it blows to, seen from above (degrees) */
  cloudWind: number(14, 0, 300),
  cloudDirection: number(35, -360, 360),
  /** How fast their shape changes: 0 = never */
  cloudChange: number(0.12, 0, 10),
  /** Changing weather: minutes between two, and seconds to go over */
  changeTime: number(6, 0.2, 240),
  turnTime: number(40, 1, 600),
  /** Rain makes the road wet, and then it dries (s) */
  wetTime: number(40, 1, 600),
  dryTime: number(240, 1, 3600),
  /** Share of the dry grip that is left on a wet road */
  wetAsphalt: number(0.72, 0.1, 1),
  wetKerb: number(0.55, 0.1, 1),
  wetSidewalk: number(0.65, 0.1, 1),
  wetGrass: number(0.6, 0.1, 1),
  /** Tires begin to float on the water, and float (km/h) */
  floatStart: number(85, 30, 300),
  floatFull: number(150, 40, 400),
  /** Share of the wet grip that is left then */
  floatGrip: number(0.45, 0.05, 1),
  /** Speed of other drivers, compared with a clear day */
  rainSpeed: number(0.88, 0.3, 1),
  fogSpeed: number(0.72, 0.2, 1),
  nightSpeed: number(0.97, 0.3, 1),
  /** Time they keep to the car in front, compared with a clear day */
  rainHeadway: number(1.4, 1, 4),
} as const;

export type WeatherOptions = OptionValues<typeof WEATHER_OPTIONS>;

export const STOCK_WEATHER: WeatherOptions = stockOf(WEATHER_OPTIONS);
