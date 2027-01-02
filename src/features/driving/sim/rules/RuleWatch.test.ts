import { beforeEach, describe, expect, it } from "vitest";

import {
  City,
  Control,
  LightColor,
  type Approach,
} from "@/features/driving/sim/city";

import { fineFor, LICENCE_POINTS } from "./law";
import { STOCK_RULES } from "./options";
import { RuleWatch } from "./RuleWatch";
import { Offense, type Hit } from "./types";

const STEP = 0.05;
const city = new City();
let watch: RuleWatch;

beforeEach(() => {
  city.seconds = 0;
  watch = new RuleWatch(city, STOCK_RULES);
});

type Leg = { kmh: number; seconds: number };

/** Drives straight on, and tells every rule broken on the way */
const go = (
  from: { x: number; z: number },
  heading: { x: number; z: number },
  legs: readonly Leg[],
  hits: readonly Hit[] = [],
) => {
  const [position, found] = [{ ...from, y: 0 }, new Set<string>()];
  for (const { kmh, seconds } of legs)
    for (let time = 0; time < seconds; time += STEP) {
      const speed = kmh / 3.6;
      const velocity = { x: heading.x * speed, z: heading.z * speed };
      position.x += velocity.x * STEP;
      position.z += velocity.z * STEP;
      watch.watch(STEP, { position, velocity }, time === 0 ? hits : []);
      for (const { kind } of watch.active) found.add(kind);
    }
  return [...found];
};

/** In the right lane, before the line of a junction */
const before = ({ stop, heading, street }: Approach, distance: number) => ({
  x: stop.x - heading.x * distance - (heading.z * street.half) / 2,
  z: stop.z - heading.z * distance + (heading.x * street.half) / 2,
});

const approachWith = (control: Control) => {
  const found = city.approaches.find(
    (one) => one.control === control && one.exits.ahead,
  );
  if (!found) throw new Error("No junction like that");
  return found;
};

/** Moves the clock until the light of a junction has a color, just begun */
const waitFor = (approach: Approach, color: LightColor) => {
  while (city.lightFor(approach) === color) city.advance(0.1);
  while (city.lightFor(approach) !== color) city.advance(0.1);
};

describe("speed", () => {
  const start = { x: -5.4, z: 30 };
  const north = { x: 0, z: 1 };

  it("counts once, with the fastest moment", () => {
    expect(
      go(start, north, [
        { kmh: 80, seconds: 1.8 },
        { kmh: 95, seconds: 0.3 },
      ]),
    ).toEqual([Offense.Speeding]);
    const [deed] = watch.active;
    expect(deed).toEqual({ kind: "speeding", limitKmh: 50, topKmh: 95 });
    expect(watch.count).toBe(1);
  });

  it("minds neither a bit too much nor a short moment", () => {
    expect(go(start, north, [{ kmh: 57, seconds: 2.5 }])).toEqual([]);
    expect(
      go(start, north, [
        { kmh: 70, seconds: 1 },
        { kmh: 50, seconds: 1 },
      ]),
    ).toEqual([]);
  });
});

describe("junctions", () => {
  it("counts a red light, but neither amber nor green", () => {
    const approach = approachWith(Control.Signal);
    for (const color of Object.values(LightColor)) {
      waitFor(approach, color);
      const found = go(before(approach, 10), approach.heading, [
        { kmh: 45, seconds: 1.2 },
      ]);
      expect(found).toEqual(color === LightColor.Red ? [Offense.RedLight] : []);
      watch.reset();
    }
  });

  it("lets a car stand with its nose over the line", () => {
    const approach = approachWith(Control.Signal);
    waitFor(approach, LightColor.Red);
    expect(
      go(before(approach, 6), approach.heading, [
        { kmh: 9, seconds: 2 },
        { kmh: 0, seconds: 3 },
      ]),
    ).toEqual([]);
  });

  it("asks for a full stop at a stop sign", () => {
    const approach = approachWith(Control.Stop);
    const from = before(approach, 12);
    expect(
      go(from, approach.heading, [
        { kmh: 20, seconds: 1.5 },
        { kmh: 8, seconds: 3 },
      ]),
    ).toEqual([Offense.StopSign]);
    watch.reset();
    expect(
      go(from, approach.heading, [
        { kmh: 20, seconds: 1.8 },
        { kmh: 0, seconds: 1 },
        { kmh: 15, seconds: 2 },
      ]),
    ).toEqual([]);
  });
});

describe("the wrong place", () => {
  it("counts the left side of the street after a while", () => {
    const heading = { x: 0, z: 1 };
    expect(go({ x: 2, z: 20 }, heading, [{ kmh: 30, seconds: 3 }])).toEqual([]);
    watch.reset();
    expect(go({ x: 2, z: 20 }, heading, [{ kmh: 30, seconds: 5 }])).toEqual([
      Offense.WrongWay,
    ]);
    watch.reset();
    expect(go({ x: -2, z: 20 }, heading, [{ kmh: 30, seconds: 5 }])).toEqual(
      [],
    );
  });

  it("counts the wrong direction on the highway", () => {
    const place = { x: 1300, z: 7.75 };
    expect(go(place, { x: 1, z: 0 }, [{ kmh: 90, seconds: 6 }])).toEqual([]);
    expect(go(place, { x: -1, z: 0 }, [{ kmh: 90, seconds: 6 }])).toEqual([
      Offense.WrongWay,
    ]);
  });

  it("counts driving on the sidewalk, not standing on it", () => {
    const place = { x: -9, z: 30 };
    const heading = { x: 0, z: 1 };
    expect(go(place, heading, [{ kmh: 0, seconds: 3 }])).toEqual([]);
    expect(go(place, heading, [{ kmh: 20, seconds: 2 }])).toEqual([
      Offense.Sidewalk,
    ]);
  });
});

describe("hits", () => {
  it("only blames the player for its own", () => {
    const place = { x: -5.4, z: 30 };
    const leg = [{ kmh: 20, seconds: 0.5 }];
    const heading = { x: 0, z: 1 };
    expect(go(place, heading, leg, [{ kind: "car", fault: false }])).toEqual(
      [],
    );
    expect(go(place, heading, leg, [{ kind: "car", fault: true }])).toEqual([
      Offense.Crash,
    ]);
  });
});

describe("the law", () => {
  const over = (limitKmh: number, topKmh: number) =>
    fineFor({ kind: Offense.Speeding, limitKmh, topKmh });

  it("costs more the faster, and is stricter in town", () => {
    expect(over(50, 65)).toEqual({ euros: 100, points: 0 });
    expect(over(50, 85)).toEqual({ euros: 400, points: 4 });
    expect(over(120, 145)).toEqual({ euros: 100, points: 0 });
    expect(over(120, 220)).toEqual({ euros: 600, points: 6 });
  });

  it("has a price for everything", () => {
    for (const kind of Object.values(Offense)) {
      const { euros, points } = fineFor({ kind, limitKmh: 50, topKmh: 60 });
      expect(euros).toBeGreaterThan(0);
      expect(points).toBeLessThan(LICENCE_POINTS);
    }
  });
});

it("counts driving without lights, but not a moment to turn them on", () => {
  const unlit = (kmh: number, seconds: number) => {
    watch.reset();
    for (let time = 0; time < seconds; time += STEP)
      watch.watch(
        STEP,
        {
          position: { x: -5.4, y: 0, z: 30 },
          velocity: { x: 0, z: kmh / 3.6 },
          unlit: true,
        },
        [],
      );
    return [...watch.active].map(({ kind }) => kind);
  };
  expect(unlit(30, STOCK_RULES.lightsTime - 1)).toEqual([]);
  expect(unlit(30, STOCK_RULES.lightsTime + 1)).toEqual(["noLights"]);
  expect(unlit(0, STOCK_RULES.lightsTime + 1)).toEqual([]);
});
