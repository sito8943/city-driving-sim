import { number, stockOf, type OptionValues } from "@/shared/lib/options";

export const DASHBOARD_OPTIONS = {
  /** Times per second that numbers and lights are refreshed */
  refreshRate: number(20, 2, 60),
  /** Excess allowed before the speed sign blinks (km/h) */
  speedTolerance: number(3, 0, 50),
} as const;

export type DashboardOptions = OptionValues<typeof DASHBOARD_OPTIONS>;

export const STOCK_DASHBOARD: DashboardOptions = stockOf(DASHBOARD_OPTIONS);
