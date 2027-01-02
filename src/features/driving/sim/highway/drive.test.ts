// @vitest-environment node
import RAPIER from "@dimforge/rapier3d-compat";
import { Quaternion, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import {
  City,
  DrivingSim,
  STOCK_SETUP,
  SurfaceKind,
} from "@/features/driving/sim";
import { followPath } from "@/test/keyboardDriver";
import { drive, initPhysics, pedals, speedKmh } from "@/test/simHarness";

import { sideLine } from "./geometry";
import type { Section } from "./types";

beforeAll(initPhysics);

/** Middle of a lane across some sections, with points 1 m apart */
const pathAlong = (stretches: ReadonlyArray<readonly [Section, number]>) => {
  const corners = stretches.flatMap(([{ stations, lanes }, lane]) =>
    sideLine(stations, lanes[lane].offset).map(
      ({ x, y, z }) => new Vector3(x, y, z),
    ),
  );
  const path: Vector3[] = [];
  corners.slice(1).forEach((to, index) => {
    const from = corners[index];
    const steps = Math.round(from.distanceTo(to));
    for (let step = 0; step < steps; step += 1)
      path.push(from.clone().lerp(to, step / steps));
  });
  return path;
};

const start = (path: readonly Vector3[], kmh = 0) => {
  const sim = new DrivingSim(RAPIER, STOCK_SETUP, new City());
  const way = path[3].clone().sub(path[0]);
  const rotation = new Quaternion().setFromAxisAngle(
    new Vector3(0, 1, 0),
    Math.atan2(way.x, way.z),
  );
  sim.vehicle.reset({ position: path[0], rotation });
  sim.vehicle.body.setLinvel(way.setLength(kmh / 3.6), true);
  return sim;
};

describe("driving on the highway", () => {
  const { highway } = new City();
  const at = (id: string, lane: number) => [highway.find(id), lane] as const;

  it("goes from the avenue around the ring and back with the keyboard", () => {
    const path = pathAlong([
      at("out1-gate", 1),
      at("out1-widen", 1),
      at("out1-slip", 1),
      at("out1-ramp", 0),
      at("inner-entry1", 2),
    ]);
    const sim = start(path);
    const { worstError } = followPath(sim, path, 3, 60 / 3.6);
    expect(worstError).toBeLessThan(1.5);
    const { x, z } = sim.carPose.position;
    expect(sim.place.surfaceAt(x, z)).toBe(SurfaceKind.Asphalt);
  });

  it("crosses the bridge at 80 without leaving the ground", () => {
    const path = pathAlong([
      at("out0-narrow", 1),
      at("out0-bridge", 1),
      at("out0-after", 1),
      at("out0-leave", 1),
    ]);
    const sim = start(path, 80);
    let highest = 0;
    let airborne = 0;
    const step = sim.step.bind(sim);
    sim.step = (input) => {
      step(input);
      highest = Math.max(highest, sim.carPose.position.y);
      const { wheels } = sim.vehicle;
      if (wheels.every(({ load }) => load < 50)) airborne += 1;
    };
    const { worstError } = followPath(sim, path, 3, 80 / 3.6);
    expect(worstError).toBeLessThan(1);
    expect(highest).toBeGreaterThan(5.9);
    expect(airborne).toBe(0);
  });

  it("holds 120 on the straight and turns around at its end", () => {
    const path = pathAlong([
      at("out0-long3", 1),
      at("out0-slower", 1),
      at("out0-single", 1),
      at("turn", 0),
      at("in0-single", 1),
    ]);
    const sim = start(path, 120);
    drive(sim, pedals(), 0.1);
    expect(speedKmh(sim)).toBeGreaterThan(110);
    const { worstError } = followPath(sim, path, 3, 120 / 3.6);
    expect(worstError).toBeLessThan(1.5);
    expect(
      sim.place.noticeAt(sim.carPose.position, new Vector3(-1, 0, 0)),
    ).toMatchObject({ kmh: 60 });
  });

  it("is kept on the road by the wall", () => {
    const path = pathAlong([at("out0-long0", 0)]);
    const sim = start(path, 100);
    drive(sim, pedals({ steer: 0.15, throttle: 0.3 }), 4);
    // The other direction starts at z = 0
    expect(sim.carPose.position.z).toBeGreaterThan(0.5);
  });
});
