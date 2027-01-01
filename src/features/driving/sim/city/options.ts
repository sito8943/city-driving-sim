import { number, stockOf, type OptionValues } from "@/shared/lib/options";

/** Traffic light cycle of one direction (s) */
export const LIGHT_OPTIONS = {
  green: number(16, 3, 120),
  amber: number(3, 1, 10),
  /** Both directions are red for a moment */
  allRed: number(1.5, 0, 10),
} as const;

export type LightOptions = OptionValues<typeof LIGHT_OPTIONS>;

export const STOCK_LIGHTS: LightOptions = stockOf(LIGHT_OPTIONS);
