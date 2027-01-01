import { describe, expect, it } from "vitest";

import { SurfaceKind } from "@/features/driving/sim";

import { ENGINE_SPEEDS } from "./constants";
import {
  distanceVolume,
  doppler,
  impactVolume,
  mixSpeeds,
  squeal,
  trafficRpm,
} from "./levels";
import { STOCK_SOUND } from "./options";

describe("engine mix", () => {
  it("is equally loud at any speed, with two recordings at most", () => {
    for (let rpm = 300; rpm < 8000; rpm += 37) {
      const mix = mixSpeeds(rpm, ENGINE_SPEEDS);
      const power = mix.reduce((total, share) => total + share ** 2, 0);
      expect(power).toBeCloseTo(1, 5);
      expect(mix.filter((share) => share > 1e-9).length).toBeLessThan(3);
    }
  });

  it("plays each recording alone at its own speed", () => {
    ENGINE_SPEEDS.forEach((rpm, index) =>
      expect(mixSpeeds(rpm, ENGINE_SPEEDS)[index]).toBeCloseTo(1, 5),
    );
  });
});

describe("tires", () => {
  const wheels = (slide: number) =>
    Array.from({ length: 4 }, () => ({
      grounded: true,
      slide,
      load: 3200,
      angularSpeed: 40,
    }));
  const at = (slide: number, speed = 15, surface = SurfaceKind.Asphalt) =>
    squeal(wheels(slide), speed, surface, STOCK_SOUND);

  it("are quiet with grip, and squeal when they slide", () => {
    expect(at(0.6)).toBe(0);
    expect(at(1.2)).toBeGreaterThan(0);
    expect(at(3)).toBeGreaterThan(at(1.2));
    expect(at(3)).toBeLessThanOrEqual(1);
  });

  it("do not squeal on grass, in the air or standing still", () => {
    expect(at(3, 15, SurfaceKind.Grass)).toBe(0);
    const [wheel] = wheels(3);
    const sound = (change: Partial<typeof wheel>, speed: number) =>
      squeal([{ ...wheel, ...change }], speed, "asphalt", STOCK_SOUND);
    expect(sound({ grounded: false }, 15)).toBe(0);
    expect(sound({ angularSpeed: 0 }, 0)).toBe(0);
  });
});

describe("hits", () => {
  it("are not heard in hard braking, and are in a crash", () => {
    expect(impactVolume(10 / 60, 1 / 60)).toBe(0);
    expect(impactVolume(10 / 20, 1 / 20)).toBe(0);
    expect(impactVolume(3, 1 / 60)).toBeGreaterThan(0.3);
    expect(impactVolume(20, 1 / 60)).toBe(1);
  });
});

describe("other cars", () => {
  it("change gear, and never turn slower than idle", () => {
    expect(trafficRpm(0)).toBe(850);
    expect(trafficRpm(6.5)).toBeGreaterThan(trafficRpm(7));
    expect(trafficRpm(14)).toBeLessThan(2400);
  });

  it("fade with distance, down to silence", () => {
    expect(distanceVolume(2, 70)).toBe(1);
    expect(distanceVolume(20, 70)).toBeLessThan(distanceVolume(10, 70));
    expect(distanceVolume(70, 70)).toBe(0);
  });

  it("sound higher when they come, and lower when they go", () => {
    expect(doppler(14)).toBeGreaterThan(1.03);
    expect(doppler(-14)).toBeLessThan(0.97);
  });
});
