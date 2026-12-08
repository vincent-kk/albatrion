import { expect, it } from 'vitest';

import type { CheckpointBranch } from '../../projection/candidate/children/CheckpointBranch';
import { sameCheckpointBranch } from '../utils/sameCheckpointBranch';

/** A branch proof with no layouts, differing only in its required names. */
const proof = (requiredNames: readonly string[]): CheckpointBranch => ({
  layouts: [],
  shape: { template: 1, isObjectBranch: true, isArrayBranch: false, boundLength: 0, requestedLength: 0 },
  requiredNames,
  ancestors: new Set(),
  replayChildren: new Set(),
  frontier: 0,
  hasTransientInputs: false,
});

it('compares required names as sets by size and membership', () => {
  expect(sameCheckpointBranch(proof(['a', 'a']), proof(['a', 'b']))).toBe(false);
  expect(sameCheckpointBranch(proof(['a', 'b']), proof(['b', 'a']))).toBe(true);
  expect(sameCheckpointBranch(proof(['a']), proof(['a', 'b']))).toBe(false);
});
