import type { CorpusScene } from './corpus/types';
import type { FrozenWalkMutation } from './fullWalk/frozen/core/engine/settle/solve/utils/view/collectSolvedView';
import {
  type PathReadObservation,
  createPathReadObservation,
  observePathReads,
} from './pathRead/observePathReads';

/** Run scenes in order into one observation. */
export async function observeAll(
  scenes: readonly CorpusScene[],
  judgesW = false,
  mutation?: FrozenWalkMutation,
): Promise<PathReadObservation> {
  const observation = createPathReadObservation();
  for (const scene of scenes)
    await observePathReads(scene, observation, judgesW, mutation);
  return observation;
}

/**
 * Today's observations. D140: the flag counts and the reads they make follow the flags' calls (a
 * flag is called only when what it reads changed), and the aimed list items' flag reads what arms
 * it, so the arming is one more Solve.
 */
export const PRESENT: Readonly<Record<string, PathReadObservation>> = {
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
