import { seededRandom } from "@/features/driving/sim";

import { LOOP_LEVEL } from "./constants";
import { level, loop } from "./shape";

/** Seconds before it repeats */
const LENGTH = 3.4;
const OVERLAP = 0.3;

/** Drops heard one by one, per second */
const DROPS = 420;

/** Rain on sheet metal: a soft hiss, and many short taps */
export const rainLoop = (sampleRate: number): Float32Array<ArrayBuffer> => {
  const random = seededRandom(606);
  const length = Math.round((LENGTH + OVERLAP) * sampleRate);
  const sum = new Float32Array(length);
  for (let index = 0; index < length; index += 1)
    sum[index] = (random() * 2 - 1) * 0.16;
  for (let drop = 0; drop < DROPS * (LENGTH + OVERLAP); drop += 1) {
    const start = Math.floor(random() * length);
    const strength = 0.15 + 0.85 * random() ** 4;
    const hertz = 900 + 3200 * random();
    const fade = sampleRate * (0.0015 + 0.004 * random());
    const end = Math.min(length, start + Math.round(fade * 6));
    for (let index = start; index < end; index += 1) {
      const since = index - start;
      sum[index] +=
        strength *
        Math.exp(-since / fade) *
        Math.sin((2 * Math.PI * hertz * since) / sampleRate);
    }
  }
  return level(loop(sum, Math.round(OVERLAP * sampleRate)), LOOP_LEVEL);
};
