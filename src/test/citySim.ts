import RAPIER from "@dimforge/rapier3d-compat";
import { Quaternion, Vector3 } from "three";

import {
  City,
  DriverLevel,
  DrivingSim,
  STOCK_SETUP,
  STOCK_SIM,
  type DriverLevels,
  type SimOptions,
} from "@/features/driving/sim";

import { pedals } from "./simHarness";

export const PARKED = pedals({ brake: 1 });

/** @param levels - how many drivers of each level. Only normal ones by default */
export const withTraffic = (
  cars: number,
  people = 0,
  levels: Partial<Record<DriverLevel, number>> = { normals: 1 },
  highwayCars = 0,
  policeCars = 0,
): SimOptions => ({
  ...STOCK_SIM,
  ...(Object.fromEntries(
    Object.values(DriverLevel).map((name) => [
      name,
      { ...STOCK_SIM[name], share: levels[name] ?? 0 },
    ]),
  ) as DriverLevels),
  traffic: { ...STOCK_SIM.traffic, cars },
  highway: { ...STOCK_SIM.highway, cars: highwayCars },
  pedestrians: { ...STOCK_SIM.pedestrians, people },
  police: { ...STOCK_SIM.police, cars: policeCars },
});

/** City with other cars and people */
export const createTrafficSim = (
  cars: number,
  people = 0,
  levels?: Partial<Record<DriverLevel, number>>,
  highwayCars?: number,
  policeCars?: number,
  city = new City(),
) => {
  const sim = new DrivingSim(
    RAPIER,
    STOCK_SETUP,
    city,
    withTraffic(cars, people, levels, highwayCars, policeCars),
  );
  if (!sim.traffic) throw new Error("No traffic");
  return { sim, traffic: sim.traffic };
};

/** Player's car out of the way, on the grass */
export const leaveTown = (sim: DrivingSim) =>
  sim.vehicle.reset({
    position: new Vector3(300, 0.05, 300),
    rotation: new Quaternion(),
  });
