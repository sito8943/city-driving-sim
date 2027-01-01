import {
  clamp,
  DriveLayout,
  GearboxMode,
  STOCK_SETUP,
  type CarSetup,
} from "@/features/driving/sim";
import { fromLocalObject, toLocal } from "@/shared/lib/storage";

import { AIDS, SETTING_RANGES, SETUP_STORAGE_KEY } from "./constants";
import type { NumericSetting } from "./types";

/**
 * Keeps only what is safe to simulate: unknown or wrong values are left out and
 * numbers are brought into range.
 * @param raw - anything
 */
export const readSetup = (raw: unknown): Partial<CarSetup> => {
  if (typeof raw !== "object" || raw === null) return {};
  const values = raw as Partial<Record<keyof CarSetup, unknown>>;
  const setup: Partial<CarSetup> = {};
  const layout = Object.values(DriveLayout).find((v) => v === values.layout);
  const gearbox = Object.values(GearboxMode).find((v) => v === values.gearbox);
  if (layout) setup.layout = layout;
  if (gearbox) setup.gearbox = gearbox;
  for (const key of AIDS) {
    const value = values[key];
    if (typeof value === "boolean") setup[key] = value;
  }
  for (const key of Object.keys(SETTING_RANGES) as NumericSetting[]) {
    const value = values[key];
    const { min, max } = SETTING_RANGES[key];
    if (typeof value === "number" && Number.isFinite(value))
      setup[key] = clamp(value, min, max);
  }
  return setup;
};

/**
 * Stored setup. Missing, damaged or out-of-range values fall back to stock.
 * @returns a setup that is safe to simulate
 */
export const loadSetup = (): CarSetup => {
  let stored: unknown;
  try {
    stored = fromLocalObject(SETUP_STORAGE_KEY);
  } catch (error) {
    console.warn("Stored car setup could not be read", error);
  }
  return { ...STOCK_SETUP, ...readSetup(stored) };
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
