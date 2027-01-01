import { AIDS, readSetup } from "@/features/driving/setup";
import { clamp, type CarSetup } from "@/features/driving/sim";

import { STOCK_FLAGS, TUNING_RANGES } from "./constants";
import type { CarFlags } from "./types";

type Section = Record<string, unknown>;

const isSection = (value: unknown): value is Section =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Reads the flags file. Anything missing or wrong keeps its stock value, so a
 * typo never stops the car.
 * @param raw - parsed JSON
 * @returns flags that are safe to use, and the entries that were ignored
 */
export const parseFlags = (
  raw: unknown,
): { flags: CarFlags; ignored: string[] } => {
  const ignored: string[] = [];
  const section = (name: keyof CarFlags): Section => {
    const value = isSection(raw) ? raw[name] : undefined;
    if (isSection(value)) return value;
    if (value !== undefined || !isSection(raw)) ignored.push(name);
    return {};
  };
  const features = { ...STOCK_FLAGS.features };
  for (const [key, value] of Object.entries(section("features")))
    if (key in features && typeof value === "boolean")
      features[key as keyof typeof features] = value;
    else ignored.push(`features.${key}`);

  const tuning = { ...STOCK_FLAGS.tuning };
  for (const [key, value] of Object.entries(section("tuning")))
    if (key in tuning && typeof value === "number" && Number.isFinite(value)) {
      const name = key as keyof typeof tuning;
      tuning[name] = clamp(value, ...TUNING_RANGES[name]);
    } else ignored.push(`tuning.${key}`);

  const wanted = section("setup");
  const setup = readSetup(wanted);
  for (const key of Object.keys(wanted))
    if (!(key in setup)) ignored.push(`setup.${key}`);
  return { flags: { features, tuning, setup }, ignored };
};

/**
 * @param setup - what the player chose
 * @param flags - current flags
 * @returns the setup the car really uses
 */
export const withFlags = (setup: CarSetup, flags: CarFlags): CarSetup => {
  const result = { ...setup, ...flags.setup };
  for (const aid of AIDS) result[aid] &&= flags.features[aid];
  return result;
};

/**
 * @param flags - current flags
 * @returns setup entries the player cannot change now
 */
export const lockedSettings = (flags: CarFlags): ReadonlySet<keyof CarSetup> =>
  new Set([
    ...(Object.keys(flags.setup) as Array<keyof CarSetup>),
    ...AIDS.filter((aid) => !flags.features[aid]),
  ]);
