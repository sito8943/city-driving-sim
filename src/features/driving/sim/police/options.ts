import { number, stockOf, type OptionValues } from "@/shared/lib/options";

export const POLICE_OPTIONS = {
  /** How many of the other cars are police cars */
  cars: number(8, 0, 30),
  /** After this long without one in view, a car nearby turns out to be police (s) */
  meetTime: number(30, 5, 3600),
  /** How far they see ahead, and behind (m) */
  sight: number(75, 10, 400),
  mirrorSight: number(30, 0, 200),
  /** With the siren on: share of the speed of the others */
  chaseSpeed: number(1.7, 1, 4),
  /** Cars of the police closer than this come to help (m) */
  call: number(300, 0, 3000),
  /** They catch who stands this close (m), for this long (s) */
  catchDistance: number(18, 5, 60),
  catchTime: number(2.5, 0.5, 30),
  /** Driving on for this long with them behind is running away (s) */
  fleeTime: number(12, 2, 120),
  /** They give up after not seeing the car for this long (s) */
  escapeTime: number(20, 3, 300),
  /** Time next to a reckless driver (s), who behaves after it for this long (s) */
  ticketTime: number(8, 1, 60),
  goodTime: number(180, 0, 3600),
} as const;

export type PoliceOptions = OptionValues<typeof POLICE_OPTIONS>;

export const STOCK_POLICE: PoliceOptions = stockOf(POLICE_OPTIONS);
