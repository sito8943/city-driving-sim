import { seededRandom } from "@/features/driving/sim";

import { LOOP_LEVEL } from "./constants";
import { level, loop } from "./shape";

/** Seconds of a noise before it repeats */
const LENGTH = 2.6;
const OVERLAP = 0.25;

const noise = (seconds: number, sampleRate: number, seed: number) => {
  const random = seededRandom(seed);
  return Float32Array.from(
    { length: Math.round(seconds * sampleRate) },
    () => random() * 2 - 1,
  );
};

/** Even noise. Filters turn it into wind or asphalt */
export const noiseLoop = (sampleRate: number): Float32Array<ArrayBuffer> =>
  level(
    loop(
      noise(LENGTH + OVERLAP, sampleRate, 11),
      Math.round(OVERLAP * sampleRate),
    ),
    LOOP_LEVEL,
  );

/** Notes of rubber that grabs and lets go: [Hz, width (Hz), strength] */
const SQUEAL = [
  [760, 26, 1],
  [905, 34, 0.7],
  [1530, 60, 0.35],
  [2290, 90, 0.16],
  [1100, 900, 0.3],
] as const;

/** Tires that slide on asphalt */
export const squealLoop = (sampleRate: number): Float32Array<ArrayBuffer> => {
  const source = noise(LENGTH + OVERLAP, sampleRate, 23);
  const sum = new Float32Array(source.length);
  for (const [hertz, width, strength] of SQUEAL) {
    const keep = Math.exp((-Math.PI * width) / sampleRate);
    const turn = 2 * keep * Math.cos((2 * Math.PI * hertz) / sampleRate);
    const note = new Float32Array(source.length);
    for (let index = 2; index < note.length; index += 1)
      note[index] =
        source[index] + turn * note[index - 1] - keep * keep * note[index - 2];
    level(note, strength);
    for (let index = 0; index < sum.length; index += 1)
      sum[index] += note[index];
  }
  return level(loop(sum, Math.round(OVERLAP * sampleRate)), LOOP_LEVEL);
};
