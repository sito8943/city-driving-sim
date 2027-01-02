import { ENGINE_SPEEDS } from "./constants";
import { mixSpeeds } from "./levels";
import type { Recordings } from "./Recordings";
import { Voice } from "./Voice";

/** An engine at any speed: a mix of the recordings closest to it */
export class EngineVoice {
  private readonly coasting: Voice[];
  private readonly pulling: Voice[];

  constructor(
    context: BaseAudioContext,
    { coasting, pulling }: Recordings,
    output: AudioNode,
  ) {
    const voice = (buffer: AudioBuffer) => new Voice(context, buffer, output);
    this.coasting = coasting.map(voice);
    this.pulling = pulling.map(voice);
  }

  /**
   * @param rpm - engine speed
   * @param load - throttle, 0 to 1
   * @param volume - of the whole engine
   * @param pitch - extra change of pitch, 1 = none
   * @param follow - time it takes (s)
   */
  set(
    rpm: number,
    load: number,
    volume: number,
    pitch: number,
    follow: number,
  ): void {
    mixSpeeds(rpm, ENGINE_SPEEDS).forEach((share, index) => {
      const rate = (rpm / ENGINE_SPEEDS[index]) * pitch;
      this.coasting[index].set(
        volume * share * Math.sqrt(1 - load),
        rate,
        follow,
      );
      this.pulling[index].set(volume * share * Math.sqrt(load), rate, follow);
    });
  }

  stop(): void {
    for (const voice of [...this.coasting, ...this.pulling]) voice.stop();
  }
}
