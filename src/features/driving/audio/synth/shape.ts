/** Average strength of a sound */
export const loudness = (samples: Float32Array): number =>
  Math.sqrt(
    samples.reduce((total, sample) => total + sample * sample, 0) /
      samples.length,
  );

/**
 * Centers a sound around silence and gives it a fixed strength
 * @param samples - changed in place
 * @param strength - wanted average
 */
export const level = (
  samples: Float32Array<ArrayBuffer>,
  strength: number,
): Float32Array<ArrayBuffer> => {
  const middle =
    samples.reduce((total, sample) => total + sample, 0) / samples.length;
  for (let index = 0; index < samples.length; index += 1)
    samples[index] -= middle;
  const scale = strength / Math.max(1e-9, loudness(samples));
  for (let index = 0; index < samples.length; index += 1)
    samples[index] *= scale;
  return samples;
};

/**
 * Makes a sound that can repeat without a click: its end melts into its start
 * @param samples - longer than the result by the overlap
 * @param overlap - samples that melt
 */
export const loop = (
  samples: Float32Array<ArrayBuffer>,
  overlap: number,
): Float32Array<ArrayBuffer> => {
  const length = samples.length - overlap;
  const result = samples.slice(0, length);
  for (let index = 0; index < overlap; index += 1) {
    const share = index / overlap;
    result[index] =
      samples[index] * Math.sqrt(share) +
      samples[length + index] * Math.sqrt(1 - share);
  }
  return result;
};
