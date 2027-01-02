import { number, stockOf, type OptionValues } from "@/shared/lib/options";

/** How well somebody drives, or how badly */
export const DriverLevel = {
  /** New driver, with an L on the car */
  Rookie: "rookies",
  Normal: "normals",
  Skilled: "skilled",
  Reckless: "reckless",
} as const;

export type DriverLevel = (typeof DriverLevel)[keyof typeof DriverLevel];

type Stock = Record<
  | "share"
  | "speed"
  | "accelerate"
  | "brake"
  | "pedal"
  | "cornering"
  | "headway"
  | "yieldTime"
  | "stopTime"
  | "hesitation"
  | "reaction"
  | "forgetSignals"
  | "amberBrake"
  | "overtake"
  | "overtakeGap"
  | "wander"
  | "turnWide"
  | "patience",
  number
>;

const levelOptions = (stock: Stock) =>
  ({
    /** How many there are, compared with the other levels */
    share: number(stock.share, 0, 100),
    /** These multiply the same number of `traffic` */
    speed: number(stock.speed, 0.3, 3),
    accelerate: number(stock.accelerate, 0.2, 4),
    brake: number(stock.brake, 0.3, 3),
    pedal: number(stock.pedal, 0.1, 10),
    cornering: number(stock.cornering, 0.2, 4),
    /** Also of `lineHeadway` */
    headway: number(stock.headway, 0.2, 5),
    yieldTime: number(stock.yieldTime, 0.1, 4),
    /** 0 = rolls over the stop line when nobody comes */
    stopTime: number(stock.stopTime, 0, 10),
    /** Time to get going when the road is free (s) */
    hesitation: number(stock.hesitation, 0, 10),
    /** Time to notice what the others do. Nobody is late in an emergency (s) */
    reaction: number(stock.reaction, 0, 1.5),
    /** Share of turns without a signal */
    forgetSignals: number(stock.forgetSignals, 0, 1),
    /** Goes on at amber when stopping takes harder braking (m/s2) */
    amberBrake: number(stock.amberBrake, 1, 10),
    /** Speed lost behind somebody that makes it change lane (m/s) */
    overtake: number(stock.overtake, 0, 50),
    /** Time left to the cars of that lane (s) */
    overtakeGap: number(stock.overtakeGap, 0.1, 10),
    /** Strays this far from the middle of the lane (m) */
    wander: number(stock.wander, 0, 0.6),
    /** Turns too wide, or cuts the corner when it is negative (m) */
    turnWide: number(stock.turnWide, -0.8, 0.8),
    /** Time behind somebody who does not go before it honks (s) */
    patience: number(stock.patience, 0.2, 600),
  }) as const;

export const LEVEL_OPTIONS = {
  rookies: levelOptions({
    share: 2,
    speed: 0.8,
    accelerate: 0.65,
    brake: 1.35,
    pedal: 1.5,
    cornering: 0.7,
    headway: 1.7,
    yieldTime: 1.5,
    stopTime: 2.5,
    hesitation: 1.6,
    reaction: 0.7,
    forgetSignals: 0.35,
    amberBrake: 4.5,
    // Stays where it is
    overtake: 50,
    overtakeGap: 4,
    wander: 0.28,
    turnWide: 0.5,
    patience: 9,
  }),
  normals: levelOptions({
    share: 5,
    speed: 1,
    accelerate: 1,
    brake: 1,
    pedal: 1,
    cornering: 1,
    headway: 1,
    yieldTime: 1,
    stopTime: 1,
    hesitation: 0.4,
    reaction: 0,
    forgetSignals: 0.05,
    amberBrake: 3.5,
    overtake: 4,
    overtakeGap: 2,
    wander: 0.09,
    turnWide: 0.12,
    patience: 5,
  }),
  skilled: levelOptions({
    share: 2,
    speed: 1.03,
    accelerate: 1.15,
    brake: 0.8,
    pedal: 0.8,
    cornering: 1.15,
    headway: 1.2,
    yieldTime: 0.9,
    stopTime: 1,
    hesitation: 0.1,
    reaction: 0,
    forgetSignals: 0,
    amberBrake: 3,
    overtake: 2,
    overtakeGap: 1.6,
    wander: 0.03,
    turnWide: 0,
    patience: 6,
  }),
  reckless: levelOptions({
    share: 1,
    speed: 1.35,
    accelerate: 1.8,
    brake: 1.6,
    pedal: 2,
    cornering: 1.8,
    headway: 0.45,
    yieldTime: 0.5,
    stopTime: 0,
    hesitation: 0,
    reaction: 0,
    forgetSignals: 0.7,
    amberBrake: 2.2,
    overtake: 1,
    overtakeGap: 0.6,
    wander: 0.12,
    turnWide: -0.6,
    patience: 1.5,
  }),
} as const;

export type LevelOptions = OptionValues<(typeof LEVEL_OPTIONS)["normals"]>;

/** Options of every level of drivers */
export type DriverLevels = Record<DriverLevel, LevelOptions>;

export const STOCK_LEVELS: Readonly<DriverLevels> = {
  rookies: stockOf(LEVEL_OPTIONS.rookies),
  normals: stockOf(LEVEL_OPTIONS.normals),
  skilled: stockOf(LEVEL_OPTIONS.skilled),
  reckless: stockOf(LEVEL_OPTIONS.reckless),
};

const LEVELS = Object.values(DriverLevel);

/**
 * @param lot - fixed for each driver, 0 to 1
 * @param levels - how many there are of each
 * @returns level of that driver. Normal when there is nobody of any level
 */
export const levelFor = (
  lot: number,
  levels: Readonly<DriverLevels>,
): DriverLevel => {
  let rest =
    lot * LEVELS.reduce((total, name) => total + levels[name].share, 0);
  for (const name of LEVELS) {
    rest -= levels[name].share;
    if (rest < 0) return name;
  }
  return DriverLevel.Normal;
};
