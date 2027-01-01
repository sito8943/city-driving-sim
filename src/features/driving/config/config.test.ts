import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { parseConfig, STOCK_CONFIG } from ".";
import { CONFIG_OPTIONS } from "./constants";

describe("game config", () => {
  it("ships a file with every option at its stock value", () => {
    const raw: unknown = JSON.parse(
      readFileSync("public/game-config.json", "utf8"),
    );
    expect(parseConfig(raw)).toEqual({ value: STOCK_CONFIG, ignored: [] });
    // Nothing missing either: the file is the list of what can be changed
    expect(raw).toEqual(STOCK_CONFIG);
  });

  it("has stock values inside their own range", () => {
    for (const [section, options] of Object.entries(CONFIG_OPTIONS))
      for (const [name, { stock, min, max }] of Object.entries(options))
        for (const value of [stock].flat()) {
          expect(value, `${section}.${name}`).toBeGreaterThanOrEqual(min);
          expect(value, `${section}.${name}`).toBeLessThanOrEqual(max);
        }
  });

  it("keeps stock values for typos, and numbers inside their range", () => {
    const { value, ignored } = parseConfig({
      traffic: { cars: 9999, brakes: 3, headway: "2", brake: 3 },
      car: { gears: [3, 2, 1], torque: [1, 2, 3, 4, 5, 6, 7, 8, 9999] },
      camera: 4,
      wings: {},
    });
    expect(value.traffic).toEqual({
      ...STOCK_CONFIG.traffic,
      cars: 120,
      brake: 3,
    });
    expect(value.car).toEqual({
      ...STOCK_CONFIG.car,
      torque: [1, 2, 3, 4, 5, 6, 7, 8, 1200],
    });
    expect(value.camera).toEqual(STOCK_CONFIG.camera);
    expect(ignored.sort()).toEqual([
      "camera",
      "car.gears",
      "traffic.brakes",
      "traffic.headway",
      "wings",
    ]);
  });

  it("plays with stock values when the file makes no sense", () => {
    for (const raw of [null, 3, "no", []])
      expect(parseConfig(raw)).toEqual({
        value: STOCK_CONFIG,
        ignored: ["(everything)"],
      });
  });
});
