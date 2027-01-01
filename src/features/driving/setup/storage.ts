import {
  clamp,
  DriveLayout,
  GearboxMode,
  STOCK_SETUP,
  type CarSetup,
} from "@/features/driving/sim";
import { fromLocalObject, toLocal } from "@/shared/lib/storage";

import { SETTING_RANGES, SETUP_STORAGE_KEY } from "./constants";
import type { NumericSetting } from "./types";

const pick = <T>(options: readonly T[], value: unknown, fallback: T): T =>
  options.find((option) => option === value) ?? fallback;

/**
 * Stored setup. Missing, damaged or out-of-range values fall back to stock.
 * @returns a setup that is safe to simulate
 */
export const loadSetup = (): CarSetup => {
  let stored: Partial<Record<keyof CarSetup, unknown>> = {};
  try {
    stored = fromLocalObject<typeof stored>(SETUP_STORAGE_KEY) ?? {};
  } catch (error) {
    console.warn("Stored car setup could not be read", error);
  }
  const setup: CarSetup = {
    ...STOCK_SETUP,
    layout: pick(Object.values(DriveLayout), stored.layout, STOCK_SETUP.layout),
    gearbox: pick(
      Object.values(GearboxMode),
      stored.gearbox,
      STOCK_SETUP.gearbox,
    ),
    abs: pick([true, false], stored.abs, STOCK_SETUP.abs),
    tractionControl: pick(
      [true, false],
      stored.tractionControl,
      STOCK_SETUP.tractionControl,
    ),
  };
  for (const key of Object.keys(SETTING_RANGES) as NumericSetting[]) {
    const value = stored[key];
    const { min, max } = SETTING_RANGES[key];
    if (typeof value === "number" && Number.isFinite(value))
      setup[key] = clamp(value, min, max);
  }
  return setup;
};

/** @param setup - setup to keep for the next visit */
export const saveSetup = (setup: CarSetup): void => {
  try {
    toLocal(SETUP_STORAGE_KEY, setup);
  } catch (error) {
    // Private mode or full storage: the setup still works for this visit
    console.warn("Car setup could not be saved", error);
  }
};
