/**
 * Summarize a nonempty population using linearly interpolated sample quantiles.
 * @param samples - Finite observations in acquisition order
 * @returns Median and first and third quartiles
 */
export function summarizeSamples(samples: readonly number[]) {
  const sorted = [...samples].sort((left, right) => left - right);
  /** Interpolate between adjacent order statistics at a 0–1 quantile. */
  const readQuantile = (quantile: number) => {
    const position = quantile * (sorted.length - 1);
    const lower = Math.floor(position);
    return (
      sorted[lower] +
      (sorted[Math.ceil(position)] - sorted[lower]) * (position - lower)
    );
  };
  return {
    median: readQuantile(0.5),
    q1: readQuantile(0.25),
    q3: readQuantile(0.75),
  };
}
