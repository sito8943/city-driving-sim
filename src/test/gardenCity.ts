import { readFileSync } from "node:fs";

import { City, readPlan } from "@/features/driving/sim";

/** Plan of the example city, with everything that a grid does not have */
export const GARDEN = readPlan(
  JSON.parse(readFileSync("public/cities/garden.json", "utf8")),
);

export const createGarden = () => new City(GARDEN);
