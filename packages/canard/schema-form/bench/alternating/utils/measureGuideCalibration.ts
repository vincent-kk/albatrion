import { performance } from 'node:perf_hooks';

import { summarizeSamples } from './summarizeSamples';

/**
 * Measure fixed integer work for cross-session interpretation of the JSON timing guides.
 * @returns Median milliseconds over five runs of the same 100,000-step loop
 */
export function measureGuideCalibration(): number {
  let value = 1;
  const samples = Array.from({ length: 5 }, () => {
    const start = performance.now();
    for (let index = 0; index < 100_000; index++)
      value = Math.imul(value, 1_664_525) + 1_013_904_223;
    return performance.now() - start;
  });
  if (!Number.isFinite(value))
    throw new Error('Calibration did not produce a finite result');
  return summarizeSamples(samples).median;
}
