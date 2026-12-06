import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { compareDefaultReplay } from './fixtures/defaultReplay/compareDefaultReplay';
import { generateBorrowReplays } from './fixtures/defaultReplay/generateBorrowReplays';
import { createGeneratedCoverageProbe } from './fixtures/defaultReplay/generatedJudge/createGeneratedCoverageProbe';
import { coverageCapture } from './fixtures/defaultReplay/intervalCoverage/coverageCapture';

const readings = { rebuilt: 0, native: 0 };
let builds: Promise<Awaited<ReturnType<typeof buildDefaultReplay>>[]> | undefined;

it.each([0, 1, 2])(
  'preserves internal values, order and key sets and consumer node, listener and output identity in seed %i',
  async (seed) => {
    const [frozen, current] = await (builds ??= Promise.all([
      buildDefaultReplay('frozen'),
      buildDefaultReplay('current', createGeneratedCoverageProbe(readings)),
    ]));
    const scene = generateBorrowReplays(seed);
    coverageCapture.reset();
    readings.rebuilt = readings.native = 0;
    const actual = current(scene);
    const baseline = frozen(scene);
    const traces = coverageCapture.result();
    const intervals = traces.reduce((sum, trace) => sum + trace.spans.length, 0);
    const underLoad = traces.reduce((sum, trace) => sum + (trace.load ? trace.spans.length : 0), 0);
    console.table([{ seed, intervals, underLoad, ...readings }]);
    compareDefaultReplay(actual, baseline, `seed ${seed}`);
    expect(intervals).toBeGreaterThan(0);
    expect(underLoad).toBeGreaterThan(0);
    expect(readings.rebuilt).toBeGreaterThan(0);
  },
  60_000,
);
