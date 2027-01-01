// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";

import { GearboxMode, type DriverInput } from "@/features/driving/sim";
import {
  createSim,
  driveUntil,
  initPhysics,
  pedals,
  speedKmh,
} from "@/test/simHarness";

import { ReverseAssist } from "./ReverseAssist";

beforeAll(initPhysics);

const setUp = (gearbox: GearboxMode = GearboxMode.Automatic) => {
  const sim = createSim({ gearbox });
  const assist = new ReverseAssist();
  const press = (input: Partial<DriverInput>, seconds: number) => {
    for (let step = 0; step < seconds * 120; step += 1)
      sim.step(assist.apply(pedals(input), sim.vehicle));
  };
  return { sim, press };
};

describe("reverse assist", () => {
  it("reverses on a new brake press once stopped, then drives on", () => {
    const { sim, press } = setUp();
    press({ throttle: 1 }, 2);
    press({ brake: 1 }, 4);
    expect(sim.vehicle.powertrain.gear).toBeGreaterThan(0);
    expect(Math.abs(speedKmh(sim))).toBeLessThan(0.5);

    press({}, 0.2);
    press({ brake: 1 }, 2);
    expect(sim.vehicle.powertrain.gear).toBe(-1);
    expect(speedKmh(sim)).toBeLessThan(-10);

    press({}, 0.2);
    press({ throttle: 1 }, 3);
    expect(Math.abs(speedKmh(sim))).toBeLessThan(0.5);
    press({}, 0.2);
    press({ throttle: 1 }, 2);
    expect(speedKmh(sim)).toBeGreaterThan(10);
  });

  it("leaves a manual gearbox alone", () => {
    const { sim, press } = setUp(GearboxMode.Manual);
    press({}, 0.2);
    press({ brake: 1 }, 1);
    expect(sim.vehicle.powertrain.gear).toBe(1);
  });

  it("keeps the real pedals when R is picked on the lever", () => {
    const { sim, press } = setUp();
    const { powertrain } = sim.vehicle;
    powertrain.shift(-1, GearboxMode.Automatic, 0);
    powertrain.shift(-1, GearboxMode.Automatic, 0);
    press({ throttle: 1 }, 2);
    expect(speedKmh(sim)).toBeLessThan(-10);
  });

  it("accepts R on the lever while the car creeps", () => {
    const { sim } = setUp();
    driveUntil(sim, pedals(), () => false, 5);
    const { powertrain, forwardSpeed } = sim.vehicle;
    powertrain.shift(-1, GearboxMode.Automatic, forwardSpeed);
    expect(powertrain.shift(-1, GearboxMode.Automatic, forwardSpeed)).toBe(
      true,
    );
  });
});
