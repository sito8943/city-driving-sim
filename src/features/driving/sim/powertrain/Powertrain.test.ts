import { describe, expect, it } from "vitest";

import { STOCK_CAR } from "@/features/driving/sim/vehicle";

import { engineTorque, GearboxMode, Powertrain } from ".";

describe("powertrain", () => {
  it("makes about 150 hp", () => {
    const watts = engineTorque(STOCK_CAR, 5800) * 5800 * (Math.PI / 30);
    expect(watts / 745.7).toBeGreaterThan(145);
    expect(watts / 745.7).toBeLessThan(155);
  });

  it("walks R, N, D in automatic", () => {
    const powertrain = new Powertrain(STOCK_CAR);
    powertrain.reset();
    expect(powertrain.gear).toBe(1);
    expect(powertrain.shift(1, GearboxMode.Automatic, 0)).toBe(false);
    powertrain.shift(-1, GearboxMode.Automatic, 0);
    expect(powertrain.gear).toBe(0);
    powertrain.shift(-1, GearboxMode.Automatic, 0);
    expect(powertrain.gear).toBe(-1);
  });

  it("refuses reverse while moving and downshifts that over-rev", () => {
    const powertrain = new Powertrain(STOCK_CAR);
    powertrain.reset();
    powertrain.shift(-1, GearboxMode.Automatic, 20);
    expect(powertrain.shift(-1, GearboxMode.Automatic, 20)).toBe(false);

    powertrain.reset();
    powertrain.shift(1, GearboxMode.Manual, 25);
    expect(powertrain.shift(-1, GearboxMode.Manual, 25)).toBe(false);
    expect(powertrain.gear).toBe(2);
  });
});
