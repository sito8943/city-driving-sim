import { Offense, type Deed, type Fine } from "./types";

/** After the Spanish traffic law */
const FINES: Record<Exclude<Offense, "speeding">, Fine> = {
  redLight: { euros: 200, points: 4 },
  stopSign: { euros: 200, points: 4 },
  wrongWay: { euros: 500, points: 6 },
  sidewalk: { euros: 200, points: 0 },
  noLights: { euros: 200, points: 0 },
  crash: { euros: 200, points: 0 },
  person: { euros: 500, points: 6 },
  flight: { euros: 500, points: 6 },
};

/** Up to how far over a limit, in town and out of it (km/h), and what it costs */
const SPEEDING = [
  { town: 20, road: 30, euros: 100, points: 0 },
  { town: 30, road: 50, euros: 300, points: 2 },
  { town: 40, road: 60, euros: 400, points: 4 },
  { town: 50, road: 70, euros: 500, points: 6 },
  { town: Infinity, road: Infinity, euros: 600, points: 6 },
] as const;

/** Highest limit inside a town (km/h) */
const TOWN = 50;

/** Points of a driver who has never lost any. Without them, no licence */
export const LICENCE_POINTS = 12;

/**
 * @param deed - broken rule
 * @returns what it costs, in money and in points of the licence
 */
export const fineFor = ({ kind, limitKmh = 0, topKmh = 0 }: Deed): Fine => {
  if (kind !== Offense.Speeding) return FINES[kind];
  const over = topKmh - limitKmh;
  const step =
    SPEEDING.find(
      ({ town, road }) => over <= (limitKmh <= TOWN ? town : road),
    ) ?? SPEEDING[SPEEDING.length - 1];
  return { euros: step.euros, points: step.points };
};
