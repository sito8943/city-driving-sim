/** What the instruments show besides speed and revs */
export type DashboardReadings = {
  gear: number;
  speed: number;
  abs: boolean;
  tractionControl: boolean;
  stability: boolean;
  handbrake: boolean;
  sign: { advisedKmh: number } | undefined;
  tooFast: boolean;
};
