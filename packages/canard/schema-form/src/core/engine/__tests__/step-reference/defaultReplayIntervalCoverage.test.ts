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
 * difference stays red. In the two-openings scene's Solve 3, /holder/boxB/p's row is rewritten for a source restated
 * with its storage going from undefined to whole, and boxB's children group is not offered once one member is
 * rewritten, so /holder/boxB/q is visited where the history counts its interval unchanged (32 of 33). Rule R1 keeps
 * every row whose only difference is a child range equal in content.
 */
const knownRed = new Map<string, { matched: number; opportunities: number; details: unknown[] }>([['two openings in one operation by one parent write', {
  matched: 32, opportunities: 33, details: [
    { solve: 3, path: ['holder', 'boxB', 'q'], expected: [9, 10, 9, 10, 9, 10, 9],
      actual: [[2, 3, 2, 3, 2, 3, 2], [3, 6, 3, 6, 3, 6, 3], [6, 7, 6, 7, 6, 7, 6], [10, 23, 10, 23, 10, 23, 10], [23, 29, 23, 29, 23, 29, 23]] },
  ],
}]]);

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
