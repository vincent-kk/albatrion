import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { coverageCapture } from './fixtures/defaultReplay/intervalCoverage/coverageCapture';
import { createCoverageProbe } from './fixtures/defaultReplay/intervalCoverage/createCoverageProbe';
import { readCoverage } from './fixtures/defaultReplay/intervalCoverage/readCoverage';
import { readReplayCorpusCases } from './fixtures/defaultReplay/readReplayCorpusCases';

it('borrows every unchanged interval identified by the frozen change history', async () => {
  const [frozen, current] = await Promise.all([
    buildDefaultReplay('frozen', createCoverageProbe(true)),
    buildDefaultReplay('current', createCoverageProbe(false)),
  ]);
  for (const [shape, caseName, scene] of readReplayCorpusCases()) {
    coverageCapture.reset();
    frozen(scene);
    const reference = coverageCapture.result();
    coverageCapture.reset();
    current(scene);
    const coverage = readCoverage(reference, coverageCapture.result());
    const label = caseName ? shape + ' / ' + caseName : shape;
    expect.soft(coverage.mismatchedSpans, label + ' geometry').toBe(0);
    expect
      .soft(coverage.matched, label + ' ' + JSON.stringify(coverage.details[0]))
      .toBe(coverage.opportunities);
  }
}, 120_000);
