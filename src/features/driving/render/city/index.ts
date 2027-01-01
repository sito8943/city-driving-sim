import { Group } from "three";

import type { City } from "@/features/driving/sim";

import { createBuildings } from "./buildings";
import {
  createLamps,
  createNamePlates,
  createRoadMarks,
  createSigns,
  createTrees,
  TrafficLights,
} from "./furniture";
import { createGround } from "./ground";

/**
 * Draws the city
 * @param city - city from the simulation
 * @returns scenery, and the update its traffic lights need every frame
 */
export const createCity = (city: City): { root: Group; update: () => void } => {
  const root = new Group();
  const lights = new TrafficLights(city);
  root.add(
    createGround(city),
    createBuildings(city.buildings),
    createLamps(city.lamps),
    createSigns(city),
    createNamePlates(city),
    createRoadMarks(city),
    createTrees(city.trees),
    lights.root,
  );
  return { root, update: () => lights.update() };
};
