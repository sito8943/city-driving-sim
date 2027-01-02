import { seededRandom } from "@/features/driving/sim";

/**
 * Relay of the turn signals
 * @param hertz - its two clicks sound different
 */
export const relayClick = (
  sampleRate: number,
  hertz: number,
): Float32Array<ArrayBuffer> =>
  Float32Array.from({ length: Math.round(0.04 * sampleRate) }, (_, index) => {
    const time = index / sampleRate;
    return (
      Math.sin(hertz * time * Math.PI * 2) * Math.exp(-time / 0.0035) * 0.5 +
      Math.sin(hertz * 0.37 * time * Math.PI * 2) *
        Math.exp(-time / 0.007) *
        0.3
    );
  });

/** Heavy hit: a low knock, with metal and plastic on top */
export const thud = (sampleRate: number): Float32Array<ArrayBuffer> => {
  const random = seededRandom(31);
  let dull = 0;
  return Float32Array.from(
    { length: Math.round(0.5 * sampleRate) },
    (_, index) => {
      const time = index / sampleRate;
      dull += (random() * 2 - 1 - dull) * 0.25;
      const knock =
        Math.sin(
          (48 * time + 1.6 * (1 - Math.exp(-time / 0.03))) * Math.PI * 2,
        ) * Math.exp(-time / 0.09);
      return (
        (knock * 0.7 + dull * Math.exp(-time / 0.045) * 1.1) *
        Math.min(1, time / 0.001)
      );
    },
  );
};
