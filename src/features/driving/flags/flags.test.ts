import { readFileSync } from "node:fs";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DriveLayout, STOCK_SETUP } from "@/features/driving/sim";

import { WATCH_INTERVAL } from "@/shared/lib/watchJson";

import { lockedSettings, STOCK_FLAGS, watchFlags, withFlags } from ".";
import { parseFlags } from "./flags";

describe("car flags", () => {
  it("ships a file where every entry is valid and none is missing", () => {
    const raw = JSON.parse(readFileSync("public/car-flags.json", "utf8")) as {
      features: object;
      tuning: object;
    };
    expect(parseFlags(raw).ignored).toEqual([]);
    expect(Object.keys(raw.features).sort()).toEqual(
      Object.keys(STOCK_FLAGS.features).sort(),
    );
    expect(Object.keys(raw.tuning).sort()).toEqual(
      Object.keys(STOCK_FLAGS.tuning).sort(),
    );
  });

  it("ignores typos and limits numbers", () => {
    const { flags, ignored } = parseFlags({
      features: { abs: "no", selfSter: false, creep: false },
      tuning: { steerRate: 900, absSlip: null },
      setup: { grip: 0.7, wings: 2 },
    });
    expect(flags.features).toEqual({ ...STOCK_FLAGS.features, creep: false });
    expect(flags.tuning).toEqual({ ...STOCK_FLAGS.tuning, steerRate: 6 });
    expect(flags.setup).toEqual({ grip: 0.7 });
    expect(ignored).toEqual([
      "features.abs",
      "features.selfSter",
      "tuning.absSlip",
      "setup.wings",
    ]);
  });

  it("wins over what the player chose and locks it", () => {
    const { flags } = parseFlags({
      features: { stability: false },
      setup: { layout: "rear" },
    });
    expect(withFlags(STOCK_SETUP, flags)).toEqual({
      ...STOCK_SETUP,
      stability: false,
      layout: DriveLayout.Rear,
    });
    expect([...lockedSettings(flags)]).toEqual(["layout", "stability"]);
    // An allowed aid stays the player's choice
    expect(withFlags({ ...STOCK_SETUP, abs: false }, flags).abs).toBe(false);
  });
});

describe("watching the flags file", () => {
  const file = vi.fn<() => string>();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", () => Promise.resolve(new Response(file())));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("reports changes only, and keeps the last good flags", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const onChange = vi.fn();
    file.mockReturnValue('{"features":{"abs":false}}');
    const stop = watchFlags(onChange);
    await vi.advanceTimersByTimeAsync(WATCH_INTERVAL * 3);
    expect(onChange).toHaveBeenCalledTimes(1);

    file.mockReturnValue('{"features":');
    await vi.advanceTimersByTimeAsync(WATCH_INTERVAL * 3);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);

    file.mockReturnValue("{}");
    await vi.advanceTimersByTimeAsync(WATCH_INTERVAL);
    expect(onChange).toHaveBeenLastCalledWith(STOCK_FLAGS);

    stop();
    file.mockReturnValue('{"features":{"abs":false}}');
    await vi.advanceTimersByTimeAsync(WATCH_INTERVAL * 3);
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
