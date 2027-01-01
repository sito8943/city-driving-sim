import { beforeEach, describe, expect, it, vi } from "vitest";

import { STOCK_SETUP } from "@/features/driving/sim";

import { loadSetup, saveSetup } from ".";
import { SETUP_STORAGE_KEY } from "./constants";

beforeEach(() => localStorage.clear());

describe("car setup storage", () => {
  it("returns what was saved", () => {
    const setup = { ...STOCK_SETUP, grip: 1.2, abs: false };
    saveSetup(setup);
    expect(loadSetup()).toEqual(setup);
  });

  it("repairs bad values", () => {
    localStorage.setItem(
      SETUP_STORAGE_KEY,
      JSON.stringify({ grip: 99, power: "lots", layout: "tracks", abs: null }),
    );
    expect(loadSetup()).toEqual({ ...STOCK_SETUP, grip: 1.4 });
  });

  it("survives broken JSON", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    localStorage.setItem(SETUP_STORAGE_KEY, "{oops");
    expect(loadSetup()).toEqual(STOCK_SETUP);
    warn.mockRestore();
  });
});
