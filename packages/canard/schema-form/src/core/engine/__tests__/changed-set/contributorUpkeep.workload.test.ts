// Slice 6 S2 count `contributorUpkeep` (design-changed-set-slice-6-rule.md section 2 row 14): per scale
// scenario at 64, 256 and 1,024, the entries the measured operation writes into the contributor order,
// the lifetimes whose result contributes to a list beyond its reading (injects, resets, a terminal
// source), in rank order. The order is the argument of the view's one merge (`mergeFieldResults`),
// wrapped here with its result unchanged; a walk that no longer merges through it fails, never reads 0.
// The order is written only at visits, so the count never exceeds `viewVisits` of the same operation.
import { expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import { runScene } from './fixtures/corpus/runScene';
import { disarmFullWalkProbe, fullWalkProbe } from './fixtures/fullWalk/fullWalkProbe';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { merges } from './fixtures/contributorUpkeep.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

vi.mock(
  '../../settle/solve/utils/view/mergeFieldResults',
  async (importOriginal) => {
    const actual =
      await importOriginal<typeof import('../../settle/solve/utils/view/mergeFieldResults')>();
    const mergeFieldResults: typeof actual.mergeFieldResults = (contributors, fields) => {
      merges.onMerge?.(contributors.length);
      return actual.mergeFieldResults(contributors, fields);
    };
    return { ...actual, mergeFieldResults };
  },
);

/** Measured on corpus K: every Solve, its visits and the entries written into the contributor order. */
const CORPUS_COUNTS = { solves: 250, viewVisits: 3883, contributorUpkeep: 17 };

it('contributorUpkeep on corpus K: written only at visits, and counted where results contribute', async () => {
  const counts = { solves: 0, viewVisits: 0, contributorUpkeep: 0 };
  fullWalkProbe.runsFrozenWalk = false;
  fullWalkProbe.onView = ({ frames }) => {
    counts.solves++;
    counts.viewVisits += frames.length;
  };
  merges.onMerge = (contributors) => {
    counts.contributorUpkeep += contributors;
  };
  try {
    for (const scene of createCorpus()) await runScene(scene, () => undefined);
  } finally {
    disarmFullWalkProbe();
    merges.onMerge = undefined;
  }
  dumpObserved('K', counts);
  expect(counts.contributorUpkeep).toBeGreaterThan(0);
  expect(counts.contributorUpkeep).toBeLessThanOrEqual(counts.viewVisits);
  expect(counts).toEqual(CORPUS_COUNTS);
}, 120_000);
