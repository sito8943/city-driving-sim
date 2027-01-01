import type { NumericSetting } from "@/features/driving/setup";

export const SECTIONS: ReadonlyArray<{
  key: "tires" | "suspension" | "engine";
  settings: readonly NumericSetting[];
}> = [
  { key: "tires", settings: ["grip", "steeringSpeed"] },
  { key: "suspension", settings: ["springs", "dampers", "antiRoll"] },
  { key: "engine", settings: ["power", "brakes", "brakeBias"] },
];
