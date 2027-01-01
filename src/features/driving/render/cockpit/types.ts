import type { LitSides, SpeedNotice } from "@/features/driving/sim";

/** What the instruments show besides speed and revs */
export type DashboardReadings = {
  gear: number;
  speed: number;
  /** Engine speed where the red zone ends */
  limiterRpm: number;
  abs: boolean;
  tractionControl: boolean;
  stability: boolean;
  handbrake: boolean;
  /** Turn signal arrows */
  arrows: LitSides;
  notice: SpeedNotice | undefined;
  tooFast: boolean;
};
