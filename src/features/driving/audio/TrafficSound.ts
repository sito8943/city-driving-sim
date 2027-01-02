import type { TrafficCar } from "@/features/driving/sim";

import { TRAFFIC_FOLLOW } from "./constants";
import { EngineVoice } from "./EngineVoice";
import { distanceVolume, doppler, roadVolume, trafficRpm } from "./levels";
import type { Recordings } from "./Recordings";
import type { SoundFrame } from "./types";
import { Voice } from "./Voice";

/** One of the cars that are heard */
type Seat = {
  car: TrafficCar | undefined;
  engine: EngineVoice;
  tires: Voice;
  side: StereoPannerNode;
  tone: BiquadFilterNode;
};

/** The closest cars around the player */
export class TrafficSound {
  private readonly seats: Seat[] = [];
  private readonly context: BaseAudioContext;
  private readonly recordings: Recordings;
  private readonly output: AudioNode;

  constructor(
    context: BaseAudioContext,
    recordings: Recordings,
    output: AudioNode,
  ) {
    this.context = context;
    this.recordings = recordings;
    this.output = output;
  }

  update({ sim, listener, options }: SoundFrame): void {
    const { traffic, vehicle } = sim;
    const { trafficVoices, trafficDistance } = options;
    this.resize(Math.round(trafficVoices));
    const distanceTo = ({ x, z }: TrafficCar) =>
      Math.hypot(
        x - listener.position.x,
        listener.position.y,
        z - listener.position.z,
      );
    const heard = (traffic?.carsEnabled ? traffic.cars : [])
      .map((car) => ({ car, distance: distanceTo(car) }))
      .filter(({ distance }) => distance < trafficDistance)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, this.seats.length);
    this.assign(heard.map(({ car }) => car));

    const player = vehicle.body.linvel();
    for (const { car, engine, tires, side, tone } of this.seats) {
      if (!car) {
        engine.set(850, 0, 0, 1, TRAFFIC_FOLLOW);
        tires.set(0, 1, TRAFFIC_FOLLOW);
        continue;
      }
      const distance = distanceTo(car);
      const x = (car.x - listener.position.x) / distance;
      const z = (car.z - listener.position.z) / distance;
      const closing =
        (player.x - car.velocity.x) * x + (player.z - car.velocity.z) * z;
      const pitch = doppler(closing);
      const volume =
        distanceVolume(distance, trafficDistance) * options.traffic;
      // A car that was hit stalls
      const running = car.loose === undefined ? 1 : 0;
      const load = Math.min(1, Math.max(0, car.acceleration / 2.5));
      engine.set(
        trafficRpm(running * car.speed),
        load * 0.6,
        volume * running * (0.32 + load * 0.25),
        pitch,
        TRAFFIC_FOLLOW,
      );
      tires.set(
        volume * roadVolume(car.speed, "asphalt") * 0.45,
        pitch,
        TRAFFIC_FOLLOW,
      );
      const time = this.context.currentTime;
      side.pan.setTargetAtTime(
        (x * listener.right.x + z * listener.right.z) * 0.85,
        time,
        0.05,
      );
      // Far away, high notes get lost in the air
      tone.frequency.setTargetAtTime(
        5000 / (1 + distance / 15),
        time,
        TRAFFIC_FOLLOW,
      );
    }
  }

  stop(): void {
    this.resize(0);
  }

  /** Cars keep their seat while they are heard, or they would change voice */
  private assign(cars: readonly TrafficCar[]): void {
    const wanted = new Set(cars);
    for (const seat of this.seats)
      if (!seat.car || !wanted.delete(seat.car)) seat.car = undefined;
    for (const car of wanted) {
      const free = this.seats.find((seat) => !seat.car);
      if (free) free.car = car;
    }
  }

  private resize(count: number): void {
    const { context, recordings } = this;
    while (this.seats.length < count) {
      const side = new StereoPannerNode(context);
      const tone = new BiquadFilterNode(context, { type: "lowpass" });
      tone.connect(side).connect(this.output);
      this.seats.push({
        car: undefined,
        engine: new EngineVoice(context, recordings, tone),
        tires: new Voice(context, recordings.noise, tone),
        side,
        tone,
      });
    }
    for (const { engine, tires, side } of this.seats.splice(count)) {
      engine.stop();
      tires.stop();
      side.disconnect();
    }
  }
}
