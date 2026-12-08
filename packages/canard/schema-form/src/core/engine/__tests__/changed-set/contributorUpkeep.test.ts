// Slice 6 S2 count `contributorUpkeep` (design-changed-set-slice-6-rule.md section 2 row 14): per scale
// scenario at 64, 256 and 1,024, the entries the measured operation writes into the contributor order,
// the lifetimes whose result contributes to a list beyond its reading (injects, resets, a terminal
// source), in rank order. The order is the argument of the view's one merge (`mergeFieldResults`),
// wrapped here with its result unchanged; a walk that no longer merges through it fails, never reads 0.
// The order is written only at visits, so the count never exceeds `viewVisits` of the same operation.
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import { runScene } from './fixtures/corpus/runScene';
import { prepareScenario } from '../scale-table/fixtures/scenarios/prepareScenario';
import { scenarios } from '../scale-table/fixtures/scenarios/scenarios';
import { sourceEngine } from '../scale-table/fixtures/sourceEngine';
import { disarmFullWalkProbe, fullWalkProbe } from './fixtures/fullWalk/fullWalkProbe';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

/** Receives the contributor order of each merge while an operation is measured. */
const merges: { onMerge?: (contributors: number) => void } = {};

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

/** The counts of one measured operation. */
interface UpkeepCounts {
  solves: number;
  merges: number;
  viewVisits: number;
  contributorUpkeep: number;
}

const SIZES = [64, 256, 1024] as const;

/** Measured counts per scenario and size: no scale form has attachments or terminal sources. */
const PRESENT_COUNTS: Readonly<Record<string, Record<number, UpkeepCounts>>> = {
  'leaf-write': {
    64: { solves: 1, merges: 1, viewVisits: 79, contributorUpkeep: 0 },
    256: { solves: 1, merges: 1, viewVisits: 271, contributorUpkeep: 0 },
    1024: { solves: 1, merges: 1, viewVisits: 1039, contributorUpkeep: 0 },
  },
  'loop-discovery': {
    64: { solves: 1, merges: 1, viewVisits: 70, contributorUpkeep: 0 },
    256: { solves: 1, merges: 1, viewVisits: 262, contributorUpkeep: 0 },
    1024: { solves: 1, merges: 1, viewVisits: 1030, contributorUpkeep: 0 },
  },
  'object-write': {
    64: { solves: 1, merges: 1, viewVisits: 67, contributorUpkeep: 0 },
    256: { solves: 1, merges: 1, viewVisits: 259, contributorUpkeep: 0 },
    1024: { solves: 1, merges: 1, viewVisits: 1027, contributorUpkeep: 0 },
  },
  load: {
    64: { solves: 1, merges: 1, viewVisits: 256, contributorUpkeep: 0 },
    256: { solves: 1, merges: 1, viewVisits: 1024, contributorUpkeep: 0 },
    1024: { solves: 1, merges: 1, viewVisits: 4096, contributorUpkeep: 0 },
  },
  'load-defaults': {
    64: { solves: 65, merges: 65, viewVisits: 4225, contributorUpkeep: 0 },
    256: { solves: 257, merges: 257, viewVisits: 66049, contributorUpkeep: 0 },
    1024: { solves: 1025, merges: 1025, viewVisits: 1050625, contributorUpkeep: 0 },
  },
  'array-front-insert': {
    64: { solves: 1, merges: 1, viewVisits: 83, contributorUpkeep: 0 },
    256: { solves: 1, merges: 1, viewVisits: 275, contributorUpkeep: 0 },
    1024: { solves: 1, merges: 1, viewVisits: 1043, contributorUpkeep: 0 },
  },
  'context-change': {
    64: { solves: 1, merges: 1, viewVisits: 66, contributorUpkeep: 0 },
    256: { solves: 1, merges: 1, viewVisits: 258, contributorUpkeep: 0 },
    1024: { solves: 1, merges: 1, viewVisits: 1026, contributorUpkeep: 0 },
  },
  'subtree-reset': {
    64: { solves: 1, merges: 1, viewVisits: 82, contributorUpkeep: 0 },
    256: { solves: 1, merges: 1, viewVisits: 274, contributorUpkeep: 0 },
    1024: { solves: 1, merges: 1, viewVisits: 1042, contributorUpkeep: 0 },
  },
  'batch-write': {
    64: { solves: 64, merges: 64, viewVisits: 4160, contributorUpkeep: 0 },
    256: { solves: 256, merges: 256, viewVisits: 65792, contributorUpkeep: 0 },
    1024: { solves: 1024, merges: 1024, viewVisits: 1049600, contributorUpkeep: 0 },
  },
  commit: {
    64: { solves: 1, merges: 1, viewVisits: 65, contributorUpkeep: 0 },
    256: { solves: 1, merges: 1, viewVisits: 257, contributorUpkeep: 0 },
    1024: { solves: 1, merges: 1, viewVisits: 1025, contributorUpkeep: 0 },
  },
  delivery: {
    64: { solves: 1, merges: 1, viewVisits: 82, contributorUpkeep: 0 },
    256: { solves: 1, merges: 1, viewVisits: 274, contributorUpkeep: 0 },
    1024: { solves: 1, merges: 1, viewVisits: 1042, contributorUpkeep: 0 },
  },
};

/**
 * Measure one scenario at one size.
 * @param createScenario - Scale scenario factory
 * @param size - Scenario width
 * @returns The counts of its measured operation
 */
function measureUpkeep(
  createScenario: (typeof scenarios)[keyof typeof scenarios],
  size: number,
): UpkeepCounts {
  const counts: UpkeepCounts = { solves: 0, merges: 0, viewVisits: 0, contributorUpkeep: 0 };
  let isMeasuring = false;
  fullWalkProbe.runsFrozenWalk = false;
  fullWalkProbe.onView = ({ frames }) => {
    if (!isMeasuring) return;
    counts.solves++;
    counts.viewVisits += frames.length;
  };
  merges.onMerge = (contributors) => {
    if (!isMeasuring) return;
    counts.merges++;
    counts.contributorUpkeep += contributors;
  };
  try {
    const run = prepareScenario(createScenario(size), sourceEngine);
    isMeasuring = true;
    run();
  } finally {
    disarmFullWalkProbe();
    merges.onMerge = undefined;
  }
  return counts;
}

describe('contributorUpkeep: the contributor order per measured scale operation', () => {
  it.each(Object.entries(scenarios))('%s', (name, createScenario) => {
    const observed: Record<number, UpkeepCounts> = {};
    for (const size of SIZES) {
      const counts = measureUpkeep(createScenario, size);
      expect(counts.merges).toBe(counts.solves);
      expect(counts.contributorUpkeep).toBeLessThanOrEqual(counts.viewVisits);
      observed[size] = counts;
    }
    dumpObserved(name, observed);
    expect(observed).toEqual(PRESENT_COUNTS[name]);
  }, 120_000);
});

/** Measured on corpus K: every Solve, its visits and the entries written into the contributor order. */
const CORPUS_COUNTS = { solves: 250, viewVisits: 10525, contributorUpkeep: 17 };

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
