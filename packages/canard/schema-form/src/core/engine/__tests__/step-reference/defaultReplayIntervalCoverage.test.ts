import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { coverageCapture } from './fixtures/defaultReplay/intervalCoverage/coverageCapture';
import { createCoverageProbe } from './fixtures/defaultReplay/intervalCoverage/createCoverageProbe';
import { readCoverage } from './fixtures/defaultReplay/intervalCoverage/readCoverage';
import { readReplayCorpusCases } from './fixtures/defaultReplay/readReplayCorpusCases';

/**
 * Opportunities come from the frozen change history alone. A fresh provisional lifetime is a
 * change that history records: a field that is not live receives a new one in every Solve, so
 * intervals of such fields are never opportunities.
 */
/**
 * Scenes whose coverage differs from the frozen history, each with its exact expected difference; any other
 * difference stays red. Empty: rule R1 keeps a row whose only difference is a child range equal in content, and rule
 * O1' refuses an opening's load change only along and under its changed paths.
 */
const knownRed = new Map<string, { matched: number; opportunities: number; details: unknown[] }>();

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
    const known = knownRed.get(label);
    if (known) {
      expect.soft({ matched: coverage.matched, opportunities: coverage.opportunities, details: coverage.details },
        label + ' known red').toStrictEqual(known);
      continue;
    }
    expect
      .soft(coverage.matched, label + ' ' + JSON.stringify(coverage.details[0]))
      .toBe(coverage.opportunities);
  }
}, 120_000);
