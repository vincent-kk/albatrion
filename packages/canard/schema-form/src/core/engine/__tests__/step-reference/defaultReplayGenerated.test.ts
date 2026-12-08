import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { conflictingVirtualPointerReplay } from './fixtures/defaultReplay/conflictingVirtualPointerReplay';
import { compareDefaultReplay } from './fixtures/defaultReplay/compareDefaultReplay';
import { generateBorrowReplays } from './fixtures/defaultReplay/generateBorrowReplays';
import { borrowFeaturePool } from './fixtures/defaultReplay/generateBorrowReplays/borrowFeaturePool';
import { borrowShapeNames } from './fixtures/defaultReplay/generateBorrowReplays/borrowShapeNames';
import { buildGeneratedReplayJudges } from './fixtures/defaultReplay/generatedJudge/buildGeneratedReplayJudges';
import { compareGeneratedTupleReload } from './fixtures/defaultReplay/generatedJudge/compareGeneratedTupleReload';
import { compareUnborrowedReplay } from './fixtures/defaultReplay/generatedJudge/compareUnborrowedReplay';
import { conflictingVirtualPointerDifference } from './fixtures/defaultReplay/generatedJudge/conflictingVirtualPointerDifference';
import { readGeneratedReplayChecks } from './fixtures/defaultReplay/generatedJudge/readGeneratedReplayChecks';
import { readGeneratedReplayDifferences } from './fixtures/defaultReplay/generatedJudge/readGeneratedReplayDifferences';
import { judgeGeneratedScene } from './fixtures/defaultReplay/generatedJudge/judgeGeneratedScene';
import { measureGeneratedReplay } from './fixtures/defaultReplay/generatedJudge/measureGeneratedReplay';
import { readBorrowReplayDistribution } from './fixtures/defaultReplay/generatedJudge/readBorrowReplayDistribution';
import type { BorrowCoverage } from './fixtures/defaultReplay/generatedJudge/readBorrowCoverage';
import { artifactFolder } from './fixtures/defaultReplay/generatedJudge/artifactFolder';
import { readReplayCorpusCases } from './fixtures/defaultReplay/readReplayCorpusCases';

const defaultSeeds = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
  12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23,
];
const fullSeeds = Array.from({ length: 96 }, (_, seed) => seed);
const seeds = process.env.SCHEMA_FORM_TEST_PROFILE === 'pr' ? defaultSeeds : fullSeeds;
const readings = { rebuilt: 0, native: 0, underLoad: 0 };
const results: { seed: number; features: readonly string[]; coverage: BorrowCoverage }[] = [];
let judges: ReturnType<typeof buildGeneratedReplayJudges> | undefined;

it.each(seeds)(
  'preserves internal values, order and key sets, operation error surfaces, and object identity for node holders, listeners and root output consumers in seed %i',
  async (seed) => {
    const { frozen, current, measured, unborrowed } = await (judges ??= buildGeneratedReplayJudges(readings));
    const scene = generateBorrowReplays(seed);
    let initial: ReturnType<typeof measureGeneratedReplay> | undefined = measureGeneratedReplay(measured, scene, readings);
    const { coverage } = initial;
    const reached = { seed, features: scene.features, coverage };
    results.push(reached);
    if (artifactFolder) writeFileSync(join(artifactFolder, 'coverage-' + seed + '.json'), JSON.stringify(reached));
    expect.soft(coverage.intervals, 'borrowed intervals').toBeGreaterThan(0);
    expect.soft(coverage.underLoad, 'intervals overlapping a load').toBeGreaterThan(0);
    expect.soft(coverage.rebuilt, 'readings rebuilt from borrowed intervals').toBeGreaterThan(0);
    expect.soft(coverage.native, 'borrowed readings with installed native inputs').toBeGreaterThan(0);
    const name = `warm-${seed}`;
    judgeGeneratedScene(name, scene, (candidate, retainArms) => {
      let actual: ReturnType<typeof current> | undefined = candidate === scene && initial
        ? initial.result
        : measureGeneratedReplay(measured, candidate, readings).result;
      initial = undefined;
      let baseline: ReturnType<typeof frozen> | undefined = frozen(candidate);
      compareGeneratedTupleReload(candidate, current, actual);
      expect.soft(actual.nodeFlags, 'frozen · node holder flags and values').toStrictEqual(baseline.nodeFlags);
      compareDefaultReplay(actual, baseline, 'frozen', true);
      const arms = retainArms ? { actual, expected: baseline } : undefined;
      baseline = undefined;
      let general: ReturnType<typeof measureGeneratedReplay> | undefined = measureGeneratedReplay(unborrowed, candidate, readings);
      expect.soft(general.coverage, 'no-borrow · absence of borrowing').toStrictEqual({
        intervals: 0, underLoad: 0, rebuilt: 0, native: 0,
      });
      compareUnborrowedReplay(actual, general.result);
      expect.soft(actual.nodeFlags, 'no-borrow · node holder flags and values').toStrictEqual(general.result.nodeFlags);
      general = undefined;
      actual = undefined;
      const checked = current(candidate, undefined, { taint: true, freeze: true });
      expect.soft(checked.taint, 'node holders, listeners, reporters and handlers · internal object crossings').toStrictEqual([]);
      expect.soft(checked.contextMismatches, 'node holders · caller context identity').toStrictEqual([]);
      expect.soft(checked.frozen?.outputs, 'sealed containers · output values').toStrictEqual(checked.outputs);
      expect.soft(checked.frozen?.operationErrors, 'sealed containers · operation errors').toStrictEqual(checked.operationErrors);
      expect.soft(checked.frozen?.reports, 'sealed containers · report deliveries').toStrictEqual(checked.reports);
      expect.soft(checked.frozen?.thrown, 'sealed containers · thrown error').toStrictEqual(checked.thrown);
      return arms;
    }, current);
  },
  100_000,
);

it('composes distinct schemas and covers authored features and operation kinds across the full range', () => {
  const distribution = readBorrowReplayDistribution(fullSeeds);
  console.info('generated replay distribution', JSON.stringify(distribution));
  if (artifactFolder) writeFileSync(join(artifactFolder, 'distribution.json'), JSON.stringify(distribution, null, 2));
  expect(distribution.tuplePrefixEdits).toBeGreaterThan(0);
  expect(distribution.inactiveRegistrations.resolver).toBeGreaterThan(0);
  expect(distribution.inactiveRegistrations.value).toBeGreaterThan(0);
  expect(distribution.removeFirstItem).toBeGreaterThan(0);
  expect(distribution.moveFirstItem).toBeGreaterThan(0);
  expect(distribution.nonWideDrawn).toBeGreaterThan(0);
  expect(distribution.nonWideExercised / distribution.nonWideDrawn).toBe(1);
  expect(distribution.schemas).toBeGreaterThanOrEqual(90);
  for (const feature of borrowFeaturePool) {
    expect(distribution.repeated[feature], feature + ' repeats').toBeGreaterThan(0);
    expect(distribution.insideItem[feature], feature + ' inside item').toBeGreaterThan(0);
    expect(distribution.insideAlternative[feature], feature + ' inside alternative').toBeGreaterThan(0);
    expect(distribution.insideConditional[feature], feature + ' inside conditional').toBeGreaterThan(0);
    expect(distribution.beside[feature]?.length, feature + ' companions').toBeGreaterThanOrEqual(3);
  }
  for (const kind of ['clear', 'context', 'insert', 'interaction', 'load', 'mount', 'move', 'onInactive',
    'pop', 'push', 'remove', 'reset', 'update', 'validate', 'write'])
    expect(distribution.operations[kind], kind).toBeGreaterThan(0);
  expect(distribution.repeated['dormant alternatives']).toBeGreaterThan(0);
  expect(distribution.insideItem.injections).toBeGreaterThan(0);
  expect(distribution.insideAlternative['dormant alternatives']).toBeGreaterThan(0);
  expect(distribution.operationTargets.move['array within item']).toBeGreaterThan(0);
  expect(distribution.operationTargets.write.object).toBeGreaterThan(0);
  expect(distribution.operationTargets.reset.object).toBeGreaterThan(0);
  for (const feature of borrowShapeNames) expect(distribution.features[feature], feature).toBeGreaterThan(0);
});

it('borrows intervals including under load and rebuilds borrowed readings with native inputs in every generated shape', async () => {
  const { measured } = await (judges ??= buildGeneratedReplayJudges(readings));
  const observed = new Map(results.map((row) => [row.seed, row] as const));
  const complete = seeds.map((seed) => {
    const found = observed.get(seed);
    if (found) return found;
    const scene = generateBorrowReplays(seed);
    const { coverage } = measureGeneratedReplay(measured, scene, readings);
    return { seed, features: scene.features, coverage };
  });
  const table = [...borrowShapeNames, 'total'].map((shape) => {
    const rows = complete.filter((row) => shape === 'total' || row.features.includes(shape));
    const sum = { intervals: 0, underLoad: 0, rebuilt: 0, native: 0 };
    for (const row of rows)
      for (const key of Object.keys(sum) as (keyof BorrowCoverage)[]) sum[key] += row.coverage[key];
    return { shape, seeds: rows.map(({ seed }) => seed).join(','), ...sum };
  });
  console.table(table);
  if (artifactFolder) writeFileSync(join(artifactFolder, 'coverage.json'), JSON.stringify(table, null, 2));
  expect(complete.map(({ seed }) => seed)).toStrictEqual(seeds);
  for (const { seed, coverage } of complete)
    for (const [name, count] of Object.entries(coverage)) expect.soft(count, seed + ' · ' + name).toBeGreaterThan(0);
  const operationKinds = new Set(seeds.flatMap((seed) => generateBorrowReplays(seed).operations?.map(({ kind }) => kind)));
  expect([...operationKinds].sort()).toStrictEqual([
    'clear', 'context', 'insert', 'interaction', 'load', 'mount', 'move', 'onInactive',
    'pop', 'push', 'remove', 'reset', 'update', 'validate', 'write',
  ]);
  for (const { shape, seeds: _seeds, ...counts } of table)
    for (const [name, count] of Object.entries(counts))
      expect.soft(count, `${shape} · ${name}`).toBeGreaterThan(0);
}, 300_000);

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
  const representatives = new Map(borrowShapeNames.map((feature) =>
    [feature, seeds.find((seed) => generateBorrowReplays(seed).features.includes(feature))] as const));
  expect([...representatives.values()]).not.toContain(undefined);
  for (const seed of new Set(representatives.values())) {
    if (seed === undefined) continue;
    try {
      const name = `cold-${seed}`;
      judgeGeneratedScene(name, generateBorrowReplays(seed), (scene) => {
        const frozen = coldFrozen(scene, undefined, { handedOutFirst: true });
        const actual = coldCurrent(scene, undefined, { handedOutFirst: true });
        expect.soft(actual.handedOut.nodes, 'cold · node properties by identity').toStrictEqual(frozen.handedOut.nodes);
        expect.soft(actual.handedOut.payloads, 'cold · listener payloads by identity').toStrictEqual(frozen.handedOut.payloads);
        expect.soft(actual.handedOut.outputs, 'cold · root outputs by identity').toStrictEqual(frozen.handedOut.outputs);
        expect.soft(actual.operationErrors, 'cold · operation error surfaces').toStrictEqual(frozen.operationErrors);
        expect.soft(actual.reports, 'cold · report deliveries').toStrictEqual(frozen.reports);
        expect.soft(actual.thrown, 'cold · thrown errors').toStrictEqual(frozen.thrown);
        const warmActual = warmCurrent(scene);
        const warmExpected = warmFrozen(scene);
        expect.soft(actual.handedOut, 'current · cold versus warm handed-out channels').toStrictEqual(warmActual.handedOut);
        expect.soft(frozen.handedOut, 'frozen · cold versus warm handed-out channels').toStrictEqual(warmExpected.handedOut);
        expect.soft(actual.nodeFlags, 'cold · node holder flags and values').toStrictEqual(frozen.nodeFlags);
        expect.soft(actual.nodeFlags, 'current · cold versus warm node holder flags and values').toStrictEqual(warmActual.nodeFlags);
        expect.soft(frozen.nodeFlags, 'frozen · cold versus warm node holder flags and values').toStrictEqual(warmExpected.nodeFlags);
        return { actual, expected: frozen };
      });
    } catch (error) {
      failures.push(error);
      console.error(seed, error instanceof Error ? error.message : error);
    }
  }
  expect(failures, 'first mounts and warm module order').toHaveLength(0);
}, 180_000);

it('records the effective schemas published to holders of nodes at a conflicting virtual pointer', async () => {
  const [frozen, current] = await Promise.all([buildDefaultReplay('frozen'), buildDefaultReplay('current')]);
  const scene = conflictingVirtualPointerReplay;
  const actual = current(scene).handedOut;
  const baseline = frozen(scene).handedOut;
  const effectiveSchemas = (channels: typeof actual) =>
    channels.nodes.at(-1)?.flatMap((node, index) =>
      channels.createdPaths[index] === '/holder/x' ? [(node as unknown[])[3]] : []);
  const differences = readGeneratedReplayDifferences(readGeneratedReplayChecks(() => {
    expect.soft(effectiveSchemas(actual), 'node holder · effective schema').toStrictEqual(effectiveSchemas(baseline));
  }));
  expect(differences).toStrictEqual(conflictingVirtualPointerDifference);
}, 100_000);
