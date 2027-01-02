import { LOOP_LEVEL } from "./constants";
import { level } from "./shape";

/** The two notes that cars sound at once (Hz) */
export const HORN_NOTES = [420, 500] as const;

/** Whole waves of both notes fit in it, so it repeats (s) */
const LENGTH = 0.5;

/** A metal plate that buzzes: strong overtones */
const OVERTONES = [1, 0.8, 0.62, 0.5, 0.34, 0.26, 0.16, 0.1] as const;

/** Horn of a car, for as long as somebody presses it */
export const hornLoop = (sampleRate: number): Float32Array<ArrayBuffer> => {
  const samples = new Float32Array(Math.round(LENGTH * sampleRate));
  for (let index = 0; index < samples.length; index += 1)
    for (const hertz of HORN_NOTES)
      OVERTONES.forEach((strength, order) => {
        const turns = (hertz * (order + 1) * index) / sampleRate;
        samples[index] += strength * Math.sin(2 * Math.PI * turns + order);
      });
  return level(samples, LOOP_LEVEL);
};
