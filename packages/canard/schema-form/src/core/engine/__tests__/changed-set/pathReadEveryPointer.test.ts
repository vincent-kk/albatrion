// Review claims M1, M2 and M3 on the path read of slice 6 S2, run: at the end of every Solve the
// product's path read (`instancesByPath.get`) is asked at every pointer of every occurrence of the
// projected tree, at every pointer a reader of that Solve asked and at every key of the frozen
// walk's map, and compared with the frozen walk's map (absent = undefined). Corpus K, the scale
// scenes at 256 and 1,024, and forms aimed at the claims. Each pinned difference is a present
// fact; the pins fail when it disappears.
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import { createScaleScenes } from './fixtures/corpus/scaleScenes';
import type { CorpusScene } from './fixtures/corpus/types';
import type { FrozenWalkMutation } from './fixtures/fullWalk/frozen/core/engine/settle/solve/utils/view/collectSolvedView';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { createPathReadScenes } from './fixtures/pathRead/createPathReadScenes';
import {
  type PathReadObservation,
  createPathReadObservation,
  observePathReads,
} from './fixtures/pathRead/observePathReads';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(async () => {
  await import('./fixtures/fullWalk/installFullWalkProbe');
  await import('./fixtures/probe/installEngineProbe');
});

/** Run scenes in order into one observation. */
async function observeAll(
  scenes: readonly CorpusScene[],
  judgesW = false,
  mutation?: FrozenWalkMutation,
): Promise<PathReadObservation> {
  const observation = createPathReadObservation();
  for (const scene of scenes)
    await observePathReads(scene, observation, judgesW, mutation);
  return observation;
}

describe('the path read against the frozen walk at every pointer', () => {
  it('corpus K', async () => {
    const observed = await observeAll(createCorpus());
    dumpObserved('corpus K', observed);
    expect(observed).toEqual(PRESENT['corpus K']);
  }, 300_000);

  it('sees the differences a frozen walk with two reversed frames makes on corpus K', async () => {
    const { differences, shapes } = await observeAll(createCorpus(), false, {
      reverseTwoFrames: true,
    });
    dumpObserved('reversed', {
      differences,
      shapes: Object.keys(shapes).length,
    });
    expect({ differences, shapes: Object.keys(shapes).length }).toEqual(
      REVERSED_FRAMES_SEEN,
    );
  }, 300_000);

  it.each([256, 1024])(
    'scale scenes at %i',
    async (size) => {
      const observed = await observeAll(createScaleScenes(size));
      dumpObserved(`scale ${size}`, observed);
      expect(observed).toEqual(PRESENT[`scale ${size}`]);
    },
    400_000,
  );

  it('forms aimed at M1, M2 and M3, with judge W in every Solve', async () => {
    const observed = await observeAll(createPathReadScenes(), true);
    dumpObserved('aimed', observed);
    expect(observed).toEqual(PRESENT.aimed);
  }, 120_000);
});

/** Differences and distinct shapes the comparison sees when the frozen walk reverses two frames. */
const REVERSED_FRAMES_SEEN = {
  differences: 130,
  shapes: 3,
};

/**
 * Today's observations. D140: the flag counts and the reads they make follow the flags' calls (a
 * flag is called only when what it reads changed), and the aimed list items' flag reads what arms
 * it, so the arming is one more Solve.
 */
const PRESENT: Readonly<Record<string, PathReadObservation>> = {
  'corpus K': {
    solves: 250,
    asked: 10527,
    askedByReaders: 444,
    outsideFrozen: 2,
    answeredOutsideFrozen: 0,
    differences: 0,
    shapes: {},
    sharedPointers: {
      occurrences: 0,
      live: 0,
      underSamePointer: 0,
    },
    sharedExamples: [],
    flags: {
      reported: 10,
      errors: 0,
      onCreatedHost: 5,
      errorsOnCreatedHost: 0,
    },
    wDifferences: [],
  },
  'scale 256': {
    solves: 534,
    asked: 138172,
    askedByReaders: 1546,
    outsideFrozen: 0,
    answeredOutsideFrozen: 0,
    differences: 0,
    shapes: {},
    sharedPointers: {
      occurrences: 0,
      live: 0,
      underSamePointer: 0,
    },
    sharedExamples: [],
    flags: {
      reported: 2,
      errors: 0,
      onCreatedHost: 1,
      errorsOnCreatedHost: 0,
    },
    wDifferences: [],
  },
  'scale 1024': {
    solves: 2070,
    asked: 2124988,
    askedByReaders: 6154,
    outsideFrozen: 0,
    answeredOutsideFrozen: 0,
    differences: 0,
    shapes: {},
    sharedPointers: {
      occurrences: 0,
      live: 0,
      underSamePointer: 0,
    },
    sharedExamples: [],
    flags: {
      reported: 2,
      errors: 0,
      onCreatedHost: 1,
      errorsOnCreatedHost: 0,
    },
    wDifferences: [],
  },
  aimed: {
    solves: 30,
    asked: 177,
    askedByReaders: 28,
    outsideFrozen: 4,
    answeredOutsideFrozen: 0,
    differences: 0,
    shapes: {},
    sharedPointers: {
      occurrences: 2,
      live: 0,
      underSamePointer: 0,
    },
    sharedExamples: [
      {
        scene: 'M2 object and array layouts that both have a child at /v/0',
        operation: 'load solve 1',
        pointer: '/v/0',
        product: 3,
        frozen: 3,
        occurrences: 2,
        live: 1,
      },
      {
        scene:
          'M2 the same layouts under an inactive holder, then the holder turns active',
        operation: 'load solve 1',
        pointer: '/holder/v/0',
        product: 5,
        frozen: 5,
        occurrences: 2,
        live: 0,
      },
    ],
    flags: {
      reported: 12,
      errors: 7,
      onCreatedHost: 4,
      errorsOnCreatedHost: 2,
    },
    wDifferences: [],
  },
};
