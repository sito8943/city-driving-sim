// @vitest-environment node
import RAPIER from "@dimforge/rapier3d-compat";
import { Quaternion, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import {
  DriveLayout,
  DrivingSim,
  SignKind,
  STOCK_SETUP,
  SurfaceKind,
  type CarSetup,
} from "@/features/driving/sim";
import { followPath } from "@/test/keyboardDriver";
import {
  drive,
  driveUntil,
  initPhysics,
  pedals,
  speedKmh,
} from "@/test/simHarness";

import { Control, LightColor } from ".";
import { City } from "./City";
import { STOCK_LIGHTS } from "./options";
import { cycleOf } from "./signals";

const CYCLE = cycleOf(STOCK_LIGHTS);
import { lightAt } from "./signals";

const city = new City();
const streetsOf = (bands: typeof city.map.columns) =>
  bands.flatMap(({ street }) => street ?? []);
const COLUMNS = streetsOf(city.map.columns);
const ROWS = streetsOf(city.map.rows);
const createCitySim = (setup: Partial<CarSetup> = {}) =>
  new DrivingSim(RAPIER, { ...STOCK_SETUP, ...setup }, new City());

beforeAll(initPhysics);

describe("city layout", () => {
  it("keeps buildings, lamps and posts off the streets", () => {
    for (const { minX, maxX, minZ, maxZ } of city.buildings)
      for (const [x, z] of [
        [minX, minZ],
        [minX, maxZ],
        [maxX, minZ],
        [maxX, maxZ],
      ])
        expect(city.surfaceAt(x, z)).toBe(SurfaceKind.Sidewalk);
    const posts = [
      ...city.lamps,
      ...city.limitSigns,
      ...city.approaches.map(({ post }) => post),
    ];
    for (const { x, z } of posts)
      expect(city.surfaceAt(x, z)).toBe(SurfaceKind.Sidewalk);
  });

  it("stops cars on asphalt before every controlled junction", () => {
    const controlled = city.approaches.filter(({ control }) => control);
    expect(controlled.length).toBeGreaterThan(30);
    for (const { stop } of controlled)
      expect(city.surfaceAt(stop.x, stop.z)).toBe(SurfaceKind.Asphalt);
    const { position } = city.spawn;
    expect(city.surfaceAt(position.x, position.z)).toBe(SurfaceKind.Asphalt);
  });

  it("limits streets to 30 and avenues to 50", () => {
    const north = new Vector3(0, 0, 1);
    const east = new Vector3(1, 0, 0);
    const notice = (x: number, z: number, heading: Vector3) =>
      city.noticeAt(new Vector3(x, 0, z), heading);
    expect(notice(-5, -40, north)).toEqual({ kind: SignKind.Limit, kmh: 50 });
    expect(notice(COLUMNS[1].at - 2, -40, north)?.kmh).toBe(30);
    expect(notice(40, ROWS[3].at + 2, east)?.kmh).toBe(30);
    expect(notice(400, 0, east)).toBeUndefined();
  });
});

describe("street signs", () => {
  it("stand on the sidewalk, clear of each other", () => {
    const signs = [
      ...city.limitSigns,
      ...city.crossingSigns,
      ...city.lamps,
      ...city.approaches.filter(({ control }) => control).map((a) => a.post),
    ];
    signs.forEach(({ x, z }, index) => {
      expect(city.surfaceAt(x, z)).toBe(SurfaceKind.Sidewalk);
      for (const other of signs.slice(index + 1))
        expect(Math.hypot(x - other.x, z - other.z)).toBeGreaterThan(0.5);
    });
  });

  it("mark every crossing without traffic lights", () => {
    const quiet = city.approaches.filter(
      ({ control }) => control !== Control.Signal,
    );
    expect(quiet.length).toBeGreaterThan(0);
    for (const { stop } of quiet)
      expect(
        city.crossingSigns.some(
          ({ x, z }) => Math.hypot(x - stop.x, z - stop.z) < 6,
        ),
      ).toBe(true);
  });

  it("only send drivers to streets that exist", () => {
    for (const { stop, heading, street, exits } of city.approaches) {
      const beyond = (x: number, z: number) =>
        city.surfaceAt(
          stop.x + heading.x * 11 + x,
          stop.z + heading.z * 11 + z,
        ) === SurfaceKind.Asphalt;
      const far = street.half + 30;
      expect(beyond(heading.z * far, -heading.x * far)).toBe(exits.left);
      expect(beyond(-heading.z * far, heading.x * far)).toBe(exits.right);
      expect(beyond(heading.x * 30, heading.z * 30)).toBe(exits.ahead);
    }
  });

  it("stop a car", () => {
    const sim = createCitySim();
    const sign = sim.place.limitSigns.find(({ yaw }) => Math.cos(yaw) < -0.9);
    if (!sign) throw new Error("No sign faces a car that drives along +Z");
    sim.vehicle.reset({
      position: new Vector3(sign.x, 0.15, sign.z - 8),
      rotation: new Quaternion(),
    });
    drive(sim, pedals({ throttle: 0.4 }), 4);
    expect(sim.carPose.position.z).toBeLessThan(sign.z);
  });
});

describe("traffic lights", () => {
  it("never let both directions go", () => {
    let greens = 0;
    for (let second = 0; second < CYCLE; second += 0.1) {
      const lights = [
        lightAt("x", second, STOCK_LIGHTS),
        lightAt("z", second, STOCK_LIGHTS),
      ];
      expect(lights).toContain(LightColor.Red);
      if (lights.includes(LightColor.Green)) greens += 0.1;
    }
    expect(greens).toBeCloseTo(STOCK_LIGHTS.green * 2, 0);
  });

  it("change as the simulation runs", () => {
    const sim = createCitySim();
    const light = sim.place.approaches.find(
      ({ control }) => control === Control.Signal,
    );
    if (!light) throw new Error("The city has no traffic lights");
    const seen = new Set<LightColor | undefined>();
    for (let second = 0; second < CYCLE; second += 1) {
      sim.place.advance(1);
      seen.add(sim.place.lightFor(light));
    }
    expect(seen).toEqual(new Set(Object.values(LightColor)));
  });
});

describe("driving in the city", () => {
  it.each(Object.values(DriveLayout))(
    "goes around a block in its lane with the keyboard (%s)",
    (layout) => {
      const sim = createCitySim({ layout });
      const { position: start } = sim.place.spawn;
      // Right, right again, and so on: back to the avenue
      const left = COLUMNS[1].at + 2;
      const top = ROWS[2].at - 3.6;
      const bottom = ROWS[1].at + 2;
      const corners = [
        [start.x, start.z],
        [start.x, top],
        [left, top],
        [left, bottom],
        [start.x, bottom],
        [start.x, start.z - 8],
      ].map(([x, z]) => new Vector3(x, 0, z));
      const path = roundCorners(corners, 7);
      const { worstError } = followPath(sim, path, 3.5, 30 / 3.6);
      expect(worstError).toBeLessThan(1.5);
    },
  );

  it("climbs a kerb without flying off", () => {
    const sim = createCitySim();
    driveUntil(sim, pedals({ throttle: 1 }), () => speedKmh(sim) >= 25);
    let highest = 0;
    driveUntil(
      sim,
      pedals({ steer: -0.6 }),
      () => {
        highest = Math.max(highest, sim.carPose.position.y);
        const { x, z } = sim.carPose.position;
        return sim.place.surfaceAt(x, z) === SurfaceKind.Sidewalk;
      },
      6,
    );
    drive(sim, pedals({ brake: 1 }), 2);
    const up = new Vector3(0, 1, 0).applyQuaternion(sim.carPose.rotation);
    expect(up.y).toBeGreaterThan(0.97);
    expect(highest).toBeLessThan(1);
  });

  it("is stopped by a building", () => {
    const sim = createCitySim();
    const [building] = sim.place.buildings;
    const z = (building.minZ + building.maxZ) / 2;
    sim.vehicle.reset({
      position: new Vector3(COLUMNS[0].at, 0.02, z),
      rotation: sim.place.spawn.rotation
        .clone()
        .setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2),
    });
    drive(sim, pedals({ throttle: 1 }), 5);
    expect(sim.carPose.position.x).toBeLessThan(building.minX);
  });
});

/** Turns corner points into a path with round turns, 1 m apart */
function roundCorners(corners: readonly Vector3[], radius: number): Vector3[] {
  const path: Vector3[] = [];
  const line = (from: Vector3, to: Vector3) => {
    const steps = Math.max(1, Math.round(from.distanceTo(to)));
    for (let step = 0; step < steps; step += 1)
      path.push(from.clone().lerp(to, step / steps));
  };
  let last = corners[0];
  corners.slice(1, -1).forEach((corner, index) => {
    const before = corners[index].clone().sub(corner).setLength(radius);
    const after = corners[index + 2].clone().sub(corner).setLength(radius);
    const from = corner.clone().add(before);
    line(last, from);
    for (let step = 0; step < 11; step += 1) {
      const angle = ((step / 11) * Math.PI) / 2;
      path.push(
        corner
          .clone()
          .addScaledVector(before, 1 - Math.sin(angle))
          .addScaledVector(after, 1 - Math.cos(angle)),
      );
    }
    last = corner.clone().add(after);
  });
  line(last, corners[corners.length - 1]);
  return path;
}
