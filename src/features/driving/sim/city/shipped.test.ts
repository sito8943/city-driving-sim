// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { City } from "./City";
import { KIND_NAMES, roadOf, type CityPlan } from "./plan";
import { findProblems } from "./validate";
import { LIMIT_KMH, LOT_SIZE } from "./validate/constants";

const FOLDER = "public/cities";

const read = (file: string): unknown =>
  JSON.parse(readFileSync(`${FOLDER}/${file}`, "utf8"));

const files = readdirSync(FOLDER).filter(
  (file) => file.endsWith(".json") && file !== "city.schema.json",
);

describe("cities that are shipped", () => {
  it.each(files)("%s can be built", (file) => {
    const plan = read(file);
    expect(findProblems(plan)).toEqual([]);
    expect(new City(plan as CityPlan).approaches.length).toBeGreaterThan(0);
  });

  it("come with a guide whose example can be built", () => {
    const guide = readFileSync(`${FOLDER}/README.md`, "utf8");
    const [, example] = /```json\n([^]*?)```/.exec(guide) ?? [];
    expect(findProblems(JSON.parse(example))).toEqual([]);
  });

  it("have a schema that knows every kind of block", () => {
    const text = JSON.stringify(read("city.schema.json"));
    const roads = KIND_NAMES.filter((kind) => roadOf(kind) !== undefined);
    expect(text).toContain(`"enum":${JSON.stringify(KIND_NAMES)}`);
    expect(text).toContain(`"enum":${JSON.stringify(roads)}`);
    for (const { min, max } of [LOT_SIZE, LIMIT_KMH])
      expect(text).toContain(`"minimum":${min},"maximum":${max}`);
  });
});
