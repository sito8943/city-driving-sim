import { number, stockOf, type OptionValues } from "@/shared/lib/options";

/** What counts as breaking a rule. Nobody is fined for a slip */
export const RULE_OPTIONS = {
  /** Over the limit (km/h), and for how long (s) */
  speedMargin: number(8, 0, 60),
  speedTime: number(1.5, 0, 20),
  /** Time to slow down after a lower limit (s) */
  limitTime: number(5, 0, 30),
  /** On the left side of the road: enough to pass somebody who stands (s) */
  wrongWayTime: number(4, 0.5, 30),
  /** With the car on the sidewalk (s) */
  sidewalkTime: number(0.7, 0, 10),
  /** Without lights when they are needed (s) */
  lightsTime: number(12, 0, 120),
  /** Slower than this is a full stop (km/h) */
  stopSpeed: number(3, 0, 15),
} as const;

export type RuleOptions = OptionValues<typeof RULE_OPTIONS>;

export const STOCK_RULES: RuleOptions = stockOf(RULE_OPTIONS);
