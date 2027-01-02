import { CLICKS, ENGINE_SPEEDS } from "./constants";
import {
  engineLoop,
  hornLoop,
  noiseLoop,
  rainLoop,
  relayClick,
  squealLoop,
  sirenLoop,
  thud,
} from "./synth";

/** Samples per second. The browser adapts them to the device */
const SAMPLE_RATE = 44100;

const record = (samples: Float32Array<ArrayBuffer>): AudioBuffer => {
  const buffer = new AudioBuffer({
    length: samples.length,
    sampleRate: SAMPLE_RATE,
  });
  buffer.copyToChannel(samples, 0);
  return buffer;
};

const engine = (load: number) =>
  ENGINE_SPEEDS.map((rpm) =>
    record(engineLoop({ rpm, load, sampleRate: SAMPLE_RATE })),
  );

/** Every sound of the game, made by code: there are no audio files */
export class Recordings {
  /** One per engine speed */
  readonly coasting = engine(0);
  readonly pulling = engine(1);
  readonly noise = record(noiseLoop(SAMPLE_RATE));
  readonly rain = record(rainLoop(SAMPLE_RATE));
  readonly squeal = record(squealLoop(SAMPLE_RATE));
  readonly clickOn = record(relayClick(SAMPLE_RATE, CLICKS.on));
  readonly clickOff = record(relayClick(SAMPLE_RATE, CLICKS.off));
  readonly siren = record(sirenLoop(SAMPLE_RATE));
  readonly horn = record(hornLoop(SAMPLE_RATE));
  readonly thud = record(thud(SAMPLE_RATE));
}
