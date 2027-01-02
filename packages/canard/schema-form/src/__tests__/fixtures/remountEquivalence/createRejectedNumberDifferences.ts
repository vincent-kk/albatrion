import type { RemountMismatch, RemountScene } from './types';

/**
 * Pin the source and misfit observations lost when the corpus remounts saved output.
 * @param scene - Family with null and object writes to a number field at prefixes 3 and 4
 * @returns Exact source and warning differences with a fresh load of the output
 */
export function createRejectedNumberDifferences(
  scene: RemountScene,
): RemountMismatch[] {
  return [null, { wrong: true }].map((source, index) => ({
    scene: scene.id,
    seed: scene.seed,
    prefix: index + 3,
    differences: [
      { path: '/nodes//misfits/length', updated: 1, fresh: 0 },
      { path: '/nodes//misfits/0', updated: '/n', fresh: ['missing'] },
      { path: '/nodes/~1n/source', updated: source, fresh: undefined },
      { path: '/nodes/~1n/isMisfit', updated: true, fresh: false },
      { path: '/nodes/~1n/misfits/length', updated: 1, fresh: 0 },
      { path: '/nodes/~1n/misfits/0', updated: '/n', fresh: ['missing'] },
    ],
  }));
}
