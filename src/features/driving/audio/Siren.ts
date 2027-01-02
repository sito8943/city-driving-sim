import { bearingOf } from "./bearing";
import { TRAFFIC_FOLLOW } from "./constants";
import { sirenVolume } from "./levels";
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

  update(frame: SoundFrame): void {
    const { sim, options } = frame;
    const [closest] = (sim.traffic?.officers ?? [])
      .filter(({ duty }) => duty !== undefined)
      .map((car) => bearingOf(car, frame))
      .sort((a, b) => a.distance - b.distance);
    if (!closest) {
      this.voice.set(0, 1, TRAFFIC_FOLLOW);
      return;
    }
    const { distance, pitch, side } = closest;
    this.voice.set(
      sirenVolume(distance, options.sirenDistance) * options.sirens,
      pitch,
      TRAFFIC_FOLLOW,
    );
    this.side.pan.setTargetAtTime(side * 0.8, this.context.currentTime, 0.05);
  }
}
