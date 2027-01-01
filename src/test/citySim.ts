import RAPIER from "@dimforge/rapier3d-compat";
import { Quaternion, Vector3 } from "three";

import { City, DrivingSim, STOCK_SETUP } from "@/features/driving/sim";

import { pedals } from "./simHarness";

export const PARKED = pedals({ brake: 1 });

/** City with other cars and people */
export const createTrafficSim = (cars: number, people = 0) => {
  const sim = new DrivingSim(RAPIER, STOCK_SETUP, new City(), {
    cars,
    people,
  });
  if (!sim.traffic) throw new Error("No traffic");
  return { sim, traffic: sim.traffic };
};

/** Player's car out of the way, on the grass */
export const leaveTown = (sim: DrivingSim) =>
  sim.vehicle.reset({
    position: new Vector3(300, 0.05, 300),
    rotation: new Quaternion(),
  });
