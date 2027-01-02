// @vitest-environment node
import { describe, expect, it } from "vitest";

import { seededRandom } from "@/features/driving/sim/random";
import { SurfaceKind } from "@/features/driving/sim/surface";
import { networkOf } from "@/test/cityPicture";
import { GARDEN } from "@/test/gardenCity";

import { City } from "../City";
import {
  blockAt,
  CityPlanError,
  STOCK_CITY,
  withBlock,
  type BlockKind,
  type CityPlan,
} from "../plan";
import { findProblems, readPlan } from ".";

/** The stock city with some of its entries changed */
const change = (entries: object): unknown => ({ ...STOCK_CITY, ...entries });

const put = (
  cells: ReadonlyArray<readonly [line: number, character: number]>,
  kind: BlockKind,
  plan: CityPlan = STOCK_CITY,
) =>
  cells.reduce(
    (last, [line, character]) => withBlock(last, { line, character }, kind),
    plan,
  );

const expectProblem = (plan: unknown, ...words: readonly string[]) => {
  const problems = findProblems(plan);
  expect(problems.length).toBeGreaterThan(0);
  for (const word of words) expect(problems.join("\n")).toContain(word);
};

describe("the form of a plan", () => {
  it("accepts the cities that are shipped", () => {
    expect(findProblems(STOCK_CITY)).toEqual([]);
    expect(findProblems(GARDEN)).toEqual([]);
  });

  it("says what is missing, whatever it gets", () => {
    for (const raw of [undefined, null, 3, "no", []])
      expect(findProblems(raw)).toEqual(["A city must be an object { … }."]);
    expectProblem({}, '"map"', '"columns"', '"rows"', '"spawn"', '"legend"');
  });

  it("finds typos", () => {
    const [first, ...columns] = STOCK_CITY.columns;
    expectProblem(
      change({ columns: [{ ...first, limitKhm: 20 }, ...columns] }),
      '"columns", column 1 has an unknown entry "limitKhm"',
    );
    expectProblem(change({ legend: { "=": "road" } }), '"road"', '"street"');
    expectProblem(
      change({ rows: [{ size: 5 }] }),
      '"rows", row 1 needs a "size" from 45',
    );
  });

  it("throws every problem at once", () => {
    const read = () => readPlan(change({ name: "", seeds: 3 }));
    expect(read).toThrow(CityPlanError);
    expect(read).toThrow(/"name"[^]*"seeds"/);
    expect(() => new City(change({ map: [] }) as CityPlan)).toThrow(
      CityPlanError,
    );
  });
});

describe("the order of streets and blocks", () => {
  const { columns } = STOCK_CITY;

  it("wants a street between blocks", () => {
    expectProblem(
      change({ columns: [columns[1], ...columns.slice(1)] }),
      "columns 1 and 2 are both for blocks",
    );
    expectProblem(
      change({ columns: [columns[0], columns[2], ...columns.slice(2)] }),
      "columns 1 and 2 are both streets",
    );
  });

  it("wants one avenue in each direction, for the highway", () => {
    const street = { kind: "street", name: "Calle" };
    expectProblem(
      change({ columns: columns.with(4, street) }),
      "0 columns with an avenue",
      "highway",
    );
    expectProblem(
      change({ columns: columns.with(0, { kind: "avenue", name: "Otra" }) }),
      "2 columns with an avenue",
    );
    expectProblem(
      put([[2, 5]], "houses"),
      'Line 2, character 5: "H"',
      '"Avenida del Puerto" has to go from edge to edge',
    );
  });

  it("leaves room for the highway", () => {
    expectProblem(
      change({ columns: columns.with(1, { size: 120 }) }),
      "224 m",
      "to the left",
      "180",
    );
  });
});

describe("the map", () => {
  it("has a symbol for every column and row", () => {
    const { map } = STOCK_CITY;
    expectProblem(change({ map: map.slice(1) }), "8 lines", "9 rows");
    expectProblem(
      change({ map: map.with(2, "===") }),
      "Line 3",
      "3 characters",
      "9 columns",
    );
    expectProblem(
      change({ map: map.with(1, "=H=?#H=P=") }),
      'Line 2, character 4: "?" is not in the legend',
    );
  });

  it("has streets only where they fit", () => {
    expectProblem(put([[2, 2]], "street"), "Line 2, character 2", "no street");
    expectProblem(
      put([[1, 5]], "street"),
      'Line 1, character 5: "=" is "street"',
      '"Avenida del Puerto", of kind "avenue"',
    );
  });

  it("has no street that nobody can get to", () => {
    expectProblem(
      put(
        [
          [1, 1],
          [2, 1],
          [3, 1],
          [1, 3],
          [2, 3],
          [3, 3],
          [1, 4],
          [3, 4],
          [4, 3],
        ],
        "houses",
      ),
      "Line 1, character 2: this street is not joined",
    );
  });

  it("has no blocks that touch only at a corner", () => {
    expectProblem(
      put([[3, 3]], "houses"),
      "Line 3, character 3: two streets end at the same corner",
    );
  });

  it("begins the drive on a street, along it", () => {
    const { spawn } = STOCK_CITY;
    const from = (entries: object) =>
      change({ spawn: { ...spawn, ...entries } });
    expectProblem(from({ line: 2, character: 2 }), "not on a street");
    expectProblem(from({ line: 99 }), "not on a street");
    expectProblem(from({ heading: "left" }), "does not go that way");
    expectProblem(from({ heading: "north" }), '"down"');
    expectProblem(from({ meters: 90 }), "from 3 to 73.75");
  });
});

describe("building block by block", () => {
  it("changes a copy, and adds what the legend does not have", () => {
    const { legend, ...rest } = STOCK_CITY;
    const { P: park, ...fewer } = legend;
    expect(park).toBe("park");
    const plan = { ...rest, legend: { ...fewer, P: "houses" } } as CityPlan;
    const cell = { line: 2, character: 2 };
    const next = withBlock(plan, cell, "park");
    expect(blockAt(next, cell)).toBe("park");
    expect(blockAt(plan, cell)).toBe("houses");
    expect(findProblems(next)).toEqual([]);
    expect(blockAt(plan, { line: 0, character: 1 })).toBeUndefined();
    expect(() => withBlock(plan, { line: 1, character: 99 }, "park")).toThrow(
      "character 99",
    );
  });

  it("can build every city that it says is right", () => {
    const random = seededRandom(5);
    const upTo = (most: number) => Math.floor(random() * most);
    let built = 0;
    for (let attempt = 0; attempt < 400 && built < 25; attempt += 1) {
      let plan = attempt % 2 === 0 ? STOCK_CITY : GARDEN;
      // Anything can go anywhere: the validator finds what makes no sense
      for (let edits = 0; edits < 30; edits += 1) {
        const cell = {
          line: 1 + upTo(plan.rows.length),
          character: 1 + upTo(plan.columns.length),
        };
        const kinds: BlockKind[] = ["street", "houses", "houses", "park"];
        const next = withBlock(plan, cell, kinds[upTo(kinds.length)]);
        if (findProblems(next).length === 0) plan = next;
      }
      if (attempt % 2 === 0 ? plan === STOCK_CITY : plan === GARDEN) continue;
      built += 1;
      const city = new City(plan);
      const message = plan.map.join("\n");
      const { lanes, footways } = networkOf(city);
      const on = ({ x, z }: { x: number; z: number }) => city.surfaceAt(x, z);
      const isOn = (
        spots: ReadonlyArray<{ x: number; z: number }>,
        kind: SurfaceKind,
      ) =>
        expect(
          spots.every((spot) => on(spot) === kind),
          message,
        ).toBe(true);
      for (const { path, ways } of lanes) {
        expect(ways.length, message).toBeGreaterThan(0);
        isOn(path.samples, SurfaceKind.Asphalt);
        for (const way of ways) isOn(way.path.samples, SurfaceKind.Asphalt);
      }
      for (const { path, crossing } of footways)
        if (!crossing) isOn(path.samples, SurfaceKind.Sidewalk);
      const nodes = new Set(footways.flatMap(({ ends }) => ends));
      const seen = new Set([...nodes].slice(0, 1));
      for (const node of seen)
        for (const { ends } of node.ways) for (const end of ends) seen.add(end);
      expect(seen.size, message).toBe(nodes.size);
      isOn(city.lamps, SurfaceKind.Sidewalk);
      isOn(city.limitSigns, SurfaceKind.Sidewalk);
      isOn(city.crossingSigns, SurfaceKind.Sidewalk);
      // A house can have a park behind it, but never a street in it
      for (const { minX, maxX, minZ, maxZ } of city.buildings)
        for (const x of [minX, maxX])
          for (const z of [minZ, maxZ])
            expect(on({ x, z }), message).not.toBe(SurfaceKind.Asphalt);
    }
    expect(built).toBe(25);
  });
});
