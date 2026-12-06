import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { coverageCapture } from './fixtures/defaultReplay/intervalCoverage/coverageCapture';
import { createCoverageProbe } from './fixtures/defaultReplay/intervalCoverage/createCoverageProbe';
import { replayCorpus } from './fixtures/defaultReplay/replayCorpus';

/**
 * Borrowing off: the candidate never receives the predecessor's pages, and the view neither borrows intervals of
 * the previous runs nor the previous load's contributors. Each anchor is replaced exactly once.
 */
const borrowSwitches: Readonly<Record<string, readonly (readonly [string, string])[]>> = {
  'core/engine/settle/solve/utils/graph/settleEquations.ts': [[
    '  const beforePages = beforeFields instanceof CheckpointReadings',
    '  const beforePages = undefined && beforeFields instanceof CheckpointReadings']],
  'core/engine/settle/solve/utils/view/collectSolvedView.ts': [
    ['  const borrowsLoad = beforeTypes instanceof PreorderContributors;', '  const borrowsLoad = false && beforeTypes instanceof PreorderContributors;'],
    ['  const canBorrow = !!previousRuns && collectsAdvances;', '  const canBorrow = false && !!previousRuns && collectsAdvances;'],
  ],
};

/**
 * Turn every borrow switch off in one bundled file.
 * @param code - The file's source
 * @param path - The file's path in the bundle
 * @returns The source with its switches off; throws on a missing anchor
 */
function switchBorrowingOff(code: string, path: string): string {
  return (borrowSwitches[path] ?? []).reduce((next, [from, to]) => {
    if (next.split(from).length !== 2) throw new Error(`Missing borrow switch anchor in ${path}`);
    return next.replace(from, to);
  }, code);
}

/**
 * For each step and each node ever created, whether the node hands out the same ids object as at its previous step.
 * @param selectedIds - The handed-out ids identity channel: per step, one number per node, or undefined
 * @returns Per step, per node, `same`, `new` or `absent`
 */
function readIdsContinuity(selectedIds: readonly (readonly (number | undefined)[])[]): string[][] {
  const last: (number | undefined)[] = [];
  return selectedIds.map((row) => row.map((number, node) => {
    const before = last[node];
    last[node] = number;
    return number === undefined ? 'absent' : number === before ? 'same' : 'new';
  }));
}

let builds: Promise<Awaited<ReturnType<typeof buildDefaultReplay>>[]> | undefined;

/** The coverage probe's record of the actual borrows, extended to drop the predecessor pages. */
const coverage = createCoverageProbe(false);

/** Borrowed intervals and the live readings they cover, over every Solve of the oracle run, and over the corpus. */
const oracleBorrows = { intervals: 0, readings: 0 };
const borrowingBorrows = { intervals: 0, readings: 0 };

/**
 * Count the borrowed intervals and the live readings they cover in the coverage traces of one run.
 * @param total - The running totals to add to
 * @returns The counts of this run alone
 */
function countBorrows(total: { intervals: number; readings: number }) {
  const spans = coverageCapture.result().flatMap(({ spans }) => spans);
  const run = { intervals: spans.length, readings: spans.reduce((sum, [, , live, liveEnd]) => sum + liveEnd - live, 0) };
  total.intervals += run.intervals;
  total.readings += run.readings;
  return run;
}

/**
 * Rule B1's copy of `node.__selectedDeclarationIds__` is kept while its content is equal, so whether a node hands out
 * a new ids object is a function of content, not of whether the engine borrowed or rebuilt the reading inside. The
 * oracle for this one property is the tip with borrowing off (design section 1, borrowSwitches): no Solve borrows an
 * interval or a reading, and it creates the same nodes in the same order.
 */
it.each(replayCorpus.reachedView)('hands out the selected ids as the tip with borrowing off does in %s', async (name, scene) => {
  const [borrowing, unborrowed] = await (builds ??= Promise.all([
    buildDefaultReplay('current', coverage),
    buildDefaultReplay('current', {
      capture: coverage.capture, changesEngine: true,
      transform: (code, path) => coverage.transform(switchBorrowingOff(code, path), path),
    }),
  ]));
  coverageCapture.reset();
  const actual = borrowing(scene);
  countBorrows(borrowingBorrows);
  coverageCapture.reset();
  const oracle = unborrowed(scene);
  expect(countBorrows(oracleBorrows), `${name} · the oracle borrows`).toStrictEqual({ intervals: 0, readings: 0 });
  expect(actual.outputs, `${name} · outputs`).toStrictEqual(oracle.outputs);
  expect(actual.handedOut.createdPaths, `${name} · created nodes`).toStrictEqual(oracle.handedOut.createdPaths);
  expect(readIdsContinuity(actual.handedOut.selectedIds), `${name} · ids continuity`).toStrictEqual(readIdsContinuity(oracle.handedOut.selectedIds));
}, 60_000);

/** The comparison is not vacuous: the borrowing run borrows somewhere in the corpus. */
it('borrows in the compared run and nowhere in the oracle', () => {
  expect(oracleBorrows).toStrictEqual({ intervals: 0, readings: 0 });
  expect(borrowingBorrows.intervals).toBeGreaterThan(0);
  console.info(`borrowing run: ${borrowingBorrows.intervals} intervals, ${borrowingBorrows.readings} readings`);
});
