import { Group, type Fog, type Object3D } from "three";

import type { DrivingSim, Weather } from "@/features/driving/sim";

import { disposeTree } from "../disposeTree";
import type { GraphicsOptions } from "../options";
import type { Visibility } from "../visibility";
import type { WorldLook } from "../weather";
import { Crowd } from "./Crowd";
import { TrafficCars } from "./TrafficCars";

type RoadUsers = NonNullable<DrivingSim["traffic"]>;

/** Something that shows a fixed number of things */
type Sized<T> = { size: number; view: T };

/** Draws the cars and the people of a simulation */
export class TrafficView {
  readonly root = new Group();
  private cars: Sized<TrafficCars>;
  private crowd: Sized<Crowd>;

  private readonly look: WorldLook;

  constructor(users: RoadUsers, look: WorldLook) {
    this.look = look;
    this.cars = this.createCars(users);
    this.crowd = this.createCrowd(users);
  }

  /**
   * @param sim - simulation to draw
   * @param elapsed - frame time (s)
   * @param visibility - what this frame can show
   * @param graphics - how far away things are drawn
   */
  update(
    { traffic, place, blend }: DrivingSim,
    elapsed: number,
    visibility: Visibility,
    { carDistance, peopleDistance }: Readonly<GraphicsOptions>,
  ): void {
    if (!traffic) return;
    const { walkers } = traffic.people;
    if (this.cars.size !== traffic.cars.length) {
      this.remove(this.cars.view.root);
      this.cars = this.createCars(traffic);
    }
    if (this.crowd.size !== walkers.length) {
      this.remove(this.crowd.view.root);
      this.crowd = this.createCrowd(traffic);
    }
    this.cars.view.root.visible = traffic.carsEnabled;
    this.crowd.view.root.visible = traffic.peopleEnabled;
    if (traffic.carsEnabled)
      this.cars.view.update(
        traffic.cars,
        blend,
        visibility,
        carDistance,
        elapsed,
      );
    if (traffic.peopleEnabled)
      this.crowd.view.update(
        walkers,
        place,
        elapsed,
        visibility,
        peopleDistance,
      );
  }

  /** Lamps of the cars. Call after `update`, with the fog of this frame */
  shine(weather: Weather, fog: Fog): void {
    this.cars.view.shine(weather, fog);
  }

  private createCars({ cars }: RoadUsers): Sized<TrafficCars> {
    const view = new TrafficCars(cars);
    this.look.apply(view.root);
    this.root.add(view.root);
    return { size: cars.length, view };
  }

  private createCrowd({ people: { walkers } }: RoadUsers): Sized<Crowd> {
    const view = new Crowd(walkers);
    this.look.apply(view.root);
    this.root.add(view.root);
    return { size: walkers.length, view };
  }

  private remove(part: Object3D): void {
    this.root.remove(part);
    disposeTree(part);
  }
}
