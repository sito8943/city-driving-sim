import type { TrafficCar } from "@/features/driving/sim";

import { bearingOf } from "./bearing";
import { HORNS } from "./constants";
import { hornPitch, hornVolume } from "./levels";
import type { Recordings } from "./Recordings";
import type { SoundFrame } from "./types";
import { Voice } from "./Voice";

/** One of the cars that honk */
type Seat = {
  car: TrafficCar | undefined;
  voice: Voice;
  side: StereoPannerNode;
};

/** Horn of the player, and of the closest cars that honk */
export class Horns {
  private readonly context: BaseAudioContext;
  private readonly own: Voice;
  private readonly seats: readonly Seat[];

  constructor(
    context: BaseAudioContext,
    recordings: Recordings,
    output: AudioNode,
  ) {
    this.context = context;
    this.own = new Voice(context, recordings.horn, output);
    this.seats = Array.from({ length: HORNS.voices }, () => {
      const side = new StereoPannerNode(context);
      side.connect(output);
      return {
        car: undefined,
        voice: new Voice(context, recordings.horn, side),
        side,
      };
    });
  }

  update(frame: SoundFrame): void {
    const { sim, options } = frame;
    this.own.set(sim.horn ? HORNS.own * options.horn : 0, 1, HORNS.follow);
    const { traffic } = sim;
    const cars = traffic?.carsEnabled ? traffic.cars : [];
    const honking = cars
      .filter(({ horn }) => horn.on)
      .map((car) => ({ car, distance: bearingOf(car, frame).distance }))
      .filter(({ distance }) => distance < options.hornDistance)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, this.seats.length);
    // Whoever honks keeps its seat until it stops
    const waiting = new Set(honking.map(({ car }) => car));
    for (const seat of this.seats)
      if (!seat.car || !waiting.delete(seat.car)) seat.car = undefined;
    for (const car of waiting) {
      const free = this.seats.find((seat) => !seat.car);
      if (free) free.car = car;
    }
    for (const { car, voice, side } of this.seats) {
      if (!car) {
        voice.set(0, 1, HORNS.follow);
        continue;
      }
      const bearing = bearingOf(car, frame);
      voice.set(
        hornVolume(bearing.distance, options.hornDistance) * options.horn,
        bearing.pitch * hornPitch(cars.indexOf(car)),
        HORNS.follow,
      );
      side.pan.setTargetAtTime(
        bearing.side * 0.85,
        this.context.currentTime,
        HORNS.follow,
      );
    }
  }
}
