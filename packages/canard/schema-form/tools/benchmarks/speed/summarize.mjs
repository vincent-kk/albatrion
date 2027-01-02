import assert from 'node:assert/strict';

/** Port the linear quantile interpolation in benchmarks/alternating/utils/summarizeSamples.ts. */
export function summarize(samples) {
  assert.ok(
    samples.length && samples.every(Number.isFinite),
    'Invalid population',
  );
  const sorted = [...samples].sort((left, right) => left - right);
  const quantile = (fraction) => {
    const position = fraction * (sorted.length - 1);
    const lower = Math.floor(position);
    return (
      sorted[lower] +
      (sorted[Math.ceil(position)] - sorted[lower]) * (position - lower)
    );
  };
  return {
    median: quantile(0.5),
    q1: quantile(0.25),
    q3: quantile(0.75),
    min: sorted[0],
    max: sorted.at(-1),
  };
}

/** Compute ratios per paired round before reducing either distribution. */
export function summarizeRounds(rounds) {
  const values = { base: [], candidate: [], ratios: [] };
  for (const { slots, accepted } of rounds) {
    if (!accepted) continue;
    const means = {};
    for (const role of ['base', 'candidate']) {
      const arm = slots.filter((slot) => slot.role === role);
      if (!arm.length) continue;
      means[role] =
        arm.reduce((sum, slot) => sum + slot.ms, 0) /
        arm.reduce((sum, slot) => sum + slot.count, 0);
      values[role].push(means[role]);
    }
    if (means.base && means.candidate)
      values.ratios.push(means.candidate / means.base);
  }
  return {
    base: values.base.length ? summarize(values.base) : null,
    candidate: values.candidate.length ? summarize(values.candidate) : null,
    ratio: values.ratios.length ? summarize(values.ratios) : null,
  };
}

/** An A/A pair must meet both the direction and dispersion bounds. */
export function controlPasses(ratio, { lower, upper, relativeIqr }) {
  return Boolean(
    ratio &&
      ratio.median >= lower &&
      ratio.median <= upper &&
      (ratio.q3 - ratio.q1) / ratio.median <= relativeIqr,
  );
}
