import type { CarSetup } from "@/features/driving/sim";

export type NumericSetting = {
  [Key in keyof CarSetup]: CarSetup[Key] extends number ? Key : never;
}[keyof CarSetup];

export type SettingRange = { min: number; max: number; step: number };
