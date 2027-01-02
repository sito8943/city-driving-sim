import { LOOP_LEVEL } from "./constants";
import { level } from "./shape";

/** High and low note, as on Spanish police cars (Hz) */
export const SIREN_NOTES = [620, 460] as const;

/** Time of each note. Whole waves of both fit in it, so it repeats (s) */
const NOTE = 0.55;

/** Horns are not pure notes: strength of each overtone */
const OVERTONES = [1, 0.55, 0.4, 0.22, 0.12] as const;

/** Two notes in turns */
export const sirenLoop = (sampleRate: number): Float32Array<ArrayBuffer> => {
  const length = Math.round(NOTE * sampleRate);
  const samples = new Float32Array(length * SIREN_NOTES.length);
  SIREN_NOTES.forEach((hertz, note) => {
    for (let index = 0; index < length; index += 1) {
      const time = index / sampleRate;
      const edge = Math.min(1, time / 0.02, (NOTE - time) / 0.02);
      const wave = OVERTONES.reduce(
        (sum, strength, order) =>
          sum + strength * Math.sin(2 * Math.PI * hertz * (order + 1) * time),
        0,
      );
      samples[note * length + index] = wave * Math.max(0, edge);
    }
  });
  return level(samples, LOOP_LEVEL);
};
