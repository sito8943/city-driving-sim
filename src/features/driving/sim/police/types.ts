import type { Deed } from "@/features/driving/sim/rules";

export const PoliceStatus = {
  /** They have seen nothing */
  Calm: "calm",
  /** Siren on, behind the player */
  Chase: "chase",
} as const;

export type PoliceStatus = (typeof PoliceStatus)[keyof typeof PoliceStatus];

/** How the last chase ended */
export type Outcome = {
  kind: "caught" | "escaped";
  deeds: readonly Deed[];
  /** Since then (s) */
  age: number;
};

/** What the dashboard tells about the police */
export type PoliceReport = {
  status: PoliceStatus;
  /** Nobody sees the player: 0 to 1, where they give up */
  lost: number;
  outcome: { kind: Outcome["kind"]; count: number } | undefined;
};

/** Everything about one drive */
export type DriveSummary = {
  seconds: number;
  meters: number;
  topKmh: number;
  /** What the police caught the player for */
  deeds: readonly Deed[];
  /** Rules broken without anybody who could do something */
  unseen: number;
};
