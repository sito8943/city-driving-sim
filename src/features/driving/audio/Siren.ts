import { TRAFFIC_FOLLOW } from "./constants";
import { doppler, sirenVolume } from "./levels";
import type { Recordings } from "./Recordings";
import type { SoundFrame } from "./types";
import { Voice } from "./Voice";

/** The closest police car with its lights on */
export class Siren {
  private readonly context: BaseAudioContext;
  private readonly side: StereoPannerNode;
  private readonly voice: Voice;

  constructor(
    context: BaseAudioContext,
    recordings: Recordings,
    output: AudioNode,
  ) {
    this.context = context;
    this.side = new StereoPannerNode(context);
    this.side.connect(output);
    this.voice = new Voice(context, recordings.siren, this.side);
  }

  update({ sim, listener, options }: SoundFrame): void {
    const { position, right } = listener;
    const [closest] = (sim.traffic?.officers ?? [])
      .filter(({ duty }) => duty !== undefined)
      .map((car) => ({
        car,
        distance: Math.hypot(
          car.x - position.x,
          position.y,
          car.z - position.z,
        ),
      }))
      .sort((a, b) => a.distance - b.distance);
    if (!closest) {
      this.voice.set(0, 1, TRAFFIC_FOLLOW);
      return;
    }
    const { car, distance } = closest;
    const x = (car.x - position.x) / distance;
    const z = (car.z - position.z) / distance;
    const own = sim.vehicle.body.linvel();
    const closing = (own.x - car.velocity.x) * x + (own.z - car.velocity.z) * z;
    this.voice.set(
      sirenVolume(distance, options.sirenDistance) * options.sirens,
      doppler(closing),
      TRAFFIC_FOLLOW,
    );
    this.side.pan.setTargetAtTime(
      (x * right.x + z * right.z) * 0.8,
      this.context.currentTime,
      0.05,
    );
  }
}
