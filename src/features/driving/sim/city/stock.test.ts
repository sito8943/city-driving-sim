// @vitest-environment node
import { readFileSync } from "node:fs";

import { expect, it } from "vitest";

import { digestOf, pictureOf } from "@/test/cityPicture";

import { City } from "./City";
import { readPlan, STOCK_CITY } from ".";

/**
 * Taken from the city when its streets were still written in the code, before
 * it was built from blocks: how many things of each kind, and their digest
 */
const BEFORE_BLOCKS = {
  spawn: [2, "0351b96ab6cbb8fc"],
  buildings: [90, "86a69000476ac1f3"],
  approaches: [84, "568bb37a20b78746"],
  limitSigns: [36, "3ac0e0914c3b9f04"],
  crossingSigns: [48, "5383e6eef65fc192"],
  namePlates: [112, "4e4a2e22077e916c"],
  lamps: [120, "1750438f2a9b3efe"],
  trees: [68, "3f7aa961959a37a8"],
  outerSidewalks: [24, "36f233dc90ee1749"],
  gateAreas: [4, "1bc8104e886564e0"],
  solids: [5847, "1ee7e0f7b1e5b032"],
  hulls: [107, "5bff57744bbbf9ac"],
  grid: [40000, "e5bc5a90537a4dab"],
  lanes: [104, "91dcd70fd3227d01"],
  footways: [248, "16a9947e0a296315"],
  crossings: [84, "44c8031cb036a735"],
};

it("builds the same city as before out of blocks", () => {
  expect(digestOf(pictureOf(new City()))).toEqual(BEFORE_BLOCKS);
});

it("ships a file with the stock city", () => {
  const raw: unknown = JSON.parse(
    readFileSync("public/cities/center.json", "utf8"),
  );
  const { $schema, ...plan } = readPlan(raw) as ReturnType<typeof readPlan> & {
    $schema: string;
  };
  expect($schema).toBe("./city.schema.json");
  expect(plan).toEqual(STOCK_CITY);
});
