import { Group } from "three";

import type { City } from "@/features/driving/sim";

import { createHighwaySigns, createRails, createRoads } from "../highway";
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

/** Later than the walls, which hide most of the ground */
const GROUND_ORDER = 1;

/**
 * Draws the city
 * @param city - city from the simulation
 * @returns scenery, and the update its traffic lights need every frame
 */
export const createCity = (city: City): { root: Group; update: () => void } => {
  const root = new Group();
  const lights = new TrafficLights(city);
  const ground = createGround(city);
  const roads = createRoads(city.highway);
  for (const part of [...ground.children, ...roads.children])
    part.renderOrder = GROUND_ORDER;
  root.add(
    ground,
    roads,
    createRails(city.highway),
    createHighwaySigns(city.highway),
    createTrees(city.highway.trees),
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
