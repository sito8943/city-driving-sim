import { Group } from "three";

import type { DrivingSim } from "@/features/driving/sim";

import { Crowd } from "./Crowd";
import { TrafficCars } from "./TrafficCars";

/** Draws the cars and the people of a simulation */
export class TrafficView {
  readonly root = new Group();
  private readonly cars: TrafficCars;
  private readonly crowd: Crowd;

  constructor({ cars, people }: NonNullable<DrivingSim["traffic"]>) {
    this.cars = new TrafficCars(cars);
    this.crowd = new Crowd(people.walkers);
    this.root.add(this.cars.root, this.crowd.root);
  }

  /**
   * @param sim - simulation to draw
   * @param elapsed - frame time (s)
   */
  update({ traffic, place, blend }: DrivingSim, elapsed: number): void {
    if (!traffic) return;
    this.cars.root.visible = traffic.carsEnabled;
    this.crowd.root.visible = traffic.peopleEnabled;
    if (traffic.carsEnabled) this.cars.update(traffic.cars, blend);
    if (traffic.peopleEnabled)
      this.crowd.update(traffic.people.walkers, place, elapsed);
  }
}
