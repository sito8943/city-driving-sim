export const WeatherKind = {
  Clear: "clear",
  Cloudy: "cloudy",
  Rain: "rain",
  Fog: "fog",
} as const;

export type WeatherKind = (typeof WeatherKind)[keyof typeof WeatherKind];

/** What a player can ask for: one weather, or another one every few minutes */
export const WeatherChoice = { ...WeatherKind, Changing: "changing" } as const;

export type WeatherChoice = (typeof WeatherChoice)[keyof typeof WeatherChoice];

/** Parts of the day. The clock goes through all of them */
export const DayTime = {
  Dawn: "dawn",
  Day: "day",
  Dusk: "dusk",
  Night: "night",
} as const;

export type DayTime = (typeof DayTime)[keyof typeof DayTime];

/** What the air is like, each from 0 to 1 */
export type Air = {
  /** Share of the sky that is covered */
  clouds: number;
  rain: number;
  fog: number;
};

/** How other drivers mind the weather: these multiply their habits */
export type Conditions = {
  speed: number;
  headway: number;
  /** Braking and cornering. 1 = dry asphalt */
  grip: number;
};
