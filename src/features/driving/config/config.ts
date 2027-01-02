import { isSection, readOptions } from "@/shared/lib/options";

import { CONFIG_OPTIONS } from "./constants";
import type { GameConfig } from "./types";

/**
 * Reads the configuration file. Anything missing or wrong keeps its stock
 * value, so a typo never stops the game.
 * @param raw - parsed JSON
 * @returns a configuration that is safe to use, and the entries ignored
 */
export const parseConfig = (
  raw: unknown,
): { value: GameConfig; ignored: string[] } => {
  const sections = isSection(raw) ? raw : {};
  const ignored = isSection(raw) ? [] : ["(everything)"];
  for (const name of Object.keys(sections))
    if (!Object.hasOwn(CONFIG_OPTIONS, name)) ignored.push(name);

  const read = <K extends keyof typeof CONFIG_OPTIONS>(name: K) => {
    const section = sections[name];
    if (section !== undefined && !isSection(section)) ignored.push(name);
    return readOptions(
      CONFIG_OPTIONS[name],
      isSection(section) ? section : {},
      (option) => ignored.push(`${name}.${option}`),
    );
  };
  const value: GameConfig = {
    graphics: read("graphics"),
    camera: read("camera"),
    controls: read("controls"),
    dashboard: read("dashboard"),
    sound: read("sound"),
    car: read("car"),
    surfaces: read("surfaces"),
    turnSignals: read("turnSignals"),
    trafficLights: read("trafficLights"),
    traffic: read("traffic"),
    highway: read("highway"),
    rookies: read("rookies"),
    normals: read("normals"),
    skilled: read("skilled"),
    reckless: read("reckless"),
    pedestrians: read("pedestrians"),
    rules: read("rules"),
    police: read("police"),
    weather: read("weather"),
  };
  return { value, ignored };
};
