import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { compareDefaultReplay } from './fixtures/defaultReplay/compareDefaultReplay';
import { generateBorrowReplays } from './fixtures/defaultReplay/generateBorrowReplays';
import { borrowShapeNames } from './fixtures/defaultReplay/generateBorrowReplays/borrowShapeNames';
import { buildGeneratedReplayJudges } from './fixtures/defaultReplay/generatedJudge/buildGeneratedReplayJudges';
import { compareUnborrowedReplay } from './fixtures/defaultReplay/generatedJudge/compareUnborrowedReplay';
import { judgeGeneratedScene } from './fixtures/defaultReplay/generatedJudge/judgeGeneratedScene';
import { type BorrowCoverage, readBorrowCoverage } from './fixtures/defaultReplay/generatedJudge/readBorrowCoverage';
import { coverageCapture } from './fixtures/defaultReplay/intervalCoverage/coverageCapture';
import { readReplayCorpusCases } from './fixtures/defaultReplay/readReplayCorpusCases';

const defaultSeeds = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
  12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23,
];
const seeds = process.env.SCHEMA_FORM_TEST_PROFILE === 'pre-release'
  ? Array.from({ length: 96 }, (_, seed) => seed)
  : defaultSeeds;
const readings = { rebuilt: 0, native: 0, underLoad: 0 };
const results: { seed: number; shape: string; coverage: BorrowCoverage }[] = [];
let judges: ReturnType<typeof buildGeneratedReplayJudges> | undefined;

/**
 * Measure an independent probe pass with counters reset before every scene.
 * @param replay - A coverage-instrumented replay runner
 * @param scene - The scene whose borrows are counted
 * @returns The measured observations and replay output
 */
function measureReplay(
  replay: Awaited<ReturnType<typeof buildDefaultReplay>>,
  scene: ReturnType<typeof generateBorrowReplays>,
) {
  coverageCapture.reset();
  readings.rebuilt = readings.native = readings.underLoad = 0;
  const result = replay(scene);
  return { coverage: readBorrowCoverage(readings), result };
}

it.each(seeds)(
  'preserves internal values, order and key sets, and object identity for node holders, listeners, root output consumers and operation errors in seed %i',
  async (seed) => {
    const { frozen, current, measured, unborrowed } = await (judges ??= buildGeneratedReplayJudges(readings));
    const scene = generateBorrowReplays(seed);
    const shape = borrowShapeNames[seed % borrowShapeNames.length];
    const { coverage } = measureReplay(measured, scene);
    results.push({ seed, shape, coverage });
    expect.soft(coverage.intervals, 'borrowed intervals').toBeGreaterThan(0);
    expect.soft(coverage.underLoad, 'intervals overlapping a load').toBeGreaterThan(0);
    expect.soft(coverage.rebuilt, 'readings rebuilt from borrowed intervals').toBeGreaterThan(0);
    expect.soft(coverage.native, 'borrowed readings with installed native inputs').toBeGreaterThan(0);
    judgeGeneratedScene(`warm-${seed}`, scene, (candidate) => {
      const general = measureReplay(unborrowed, candidate);
      const actual = current(candidate, undefined, { taint: true, freeze: true });
      const baseline = frozen(candidate);
      compareDefaultReplay(actual, baseline, 'frozen');
      expect.soft(general.coverage, 'no-borrow · absence of borrowing').toStrictEqual({
        intervals: 0, underLoad: 0, rebuilt: 0, native: 0,
      });
      compareUnborrowedReplay(actual, general.result);
      expect.soft(actual.taint, 'node holders, listeners, reporters and handlers · internal object crossings').toStrictEqual([]);
      expect.soft(actual.contextMismatches, 'node holders · caller context identity').toStrictEqual([]);
      expect.soft(actual.frozen?.outputs, 'sealed containers · output values').toStrictEqual(actual.outputs);
      expect.soft(actual.frozen?.operationErrors, 'sealed containers · operation errors').toStrictEqual(actual.operationErrors);
      expect.soft(actual.frozen?.reports, 'sealed containers · report deliveries').toStrictEqual(actual.reports);
      expect.soft(actual.frozen?.thrown, 'sealed containers · thrown error').toStrictEqual(actual.thrown);
    });
  },
  100_000,
);

it('borrows intervals including under load and rebuilds borrowed readings with native inputs in every generated shape', () => {
  const table = [...borrowShapeNames, 'total'].map((shape) => {
    const rows = results.filter((row) => shape === 'total' || row.shape === shape);
    const sum = { intervals: 0, underLoad: 0, rebuilt: 0, native: 0 };
    for (const row of rows)
      for (const key of Object.keys(sum) as (keyof BorrowCoverage)[]) sum[key] += row.coverage[key];
    return { shape, seeds: rows.map(({ seed }) => seed).join(','), ...sum };
  });
  console.table(table);
  expect(results.map(({ seed }) => seed)).toStrictEqual(seeds);
  for (const { shape, seeds: _seeds, ...counts } of table)
    for (const [name, count] of Object.entries(counts))
      expect.soft(count, `${shape} · ${name}`).toBeGreaterThan(0);
});

it('preserves identity for node holders, listeners and root output consumers on the first mount and in warm module order', async () => {
  const [coldFrozen, coldCurrent, warmFrozen, warmCurrent] = await Promise.all([
    buildDefaultReplay('frozen', undefined, undefined, true),
    buildDefaultReplay('current', undefined, undefined, true),
    buildDefaultReplay('frozen'),
    buildDefaultReplay('current'),
  ]);
  const [, , primer] = readReplayCorpusCases()[0];
  warmFrozen(primer).handedOut;
  warmCurrent(primer).handedOut;
  const failures: unknown[] = [];
  for (const [seed, shape] of borrowShapeNames.entries()) {
    try {
      judgeGeneratedScene(`cold-${seed}`, generateBorrowReplays(seed), (scene) => {
        const frozen = coldFrozen(scene, undefined, { handedOutFirst: true });
        const actual = coldCurrent(scene, undefined, { handedOutFirst: true });
        expect.soft(actual.handedOut.nodes, 'cold · node properties by identity').toStrictEqual(frozen.handedOut.nodes);
        expect.soft(actual.handedOut.payloads, 'cold · listener payloads by identity').toStrictEqual(frozen.handedOut.payloads);
        expect.soft(actual.handedOut.outputs, 'cold · root outputs by identity').toStrictEqual(frozen.handedOut.outputs);
        expect.soft(actual.handedOut, 'current · cold versus warm handed-out channels').toStrictEqual(warmCurrent(scene).handedOut);
        expect.soft(frozen.handedOut, 'frozen · cold versus warm handed-out channels').toStrictEqual(warmFrozen(scene).handedOut);
      });
    } catch (error) {
      failures.push(error);
      console.error(shape, error instanceof Error ? error.message : error);
    }
  }
  expect(failures, 'first mounts and warm module order').toHaveLength(0);
}, 180_000);
