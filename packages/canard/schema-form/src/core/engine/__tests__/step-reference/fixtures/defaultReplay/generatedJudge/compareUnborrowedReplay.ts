import { expect } from 'vitest';

import type { runDefaultReplay } from '../runDefaultReplay';
import { readGeneratedIdsContinuity } from './readGeneratedIdsContinuity';

/**
 * Check outputs and consumer-selected IDs continuity against the no-borrow oracle.
 * @param actual - Current replay with borrowing permitted
 * @param general - Current replay with every borrow switched off
 */
export function compareUnborrowedReplay(
  actual: ReturnType<typeof runDefaultReplay>,
  general: ReturnType<typeof runDefaultReplay>,
): void {
  expect.soft(actual.outputs, 'no-borrow · outputs by value').toStrictEqual(general.outputs);
  expect.soft(actual.handedOut.createdPaths, 'no-borrow · node creation order').toStrictEqual(general.handedOut.createdPaths);
  expect.soft(
    readGeneratedIdsContinuity(actual.handedOut.selectedIds),
    'no-borrow · node consumer selected declaration IDs continuity',
  ).toStrictEqual(readGeneratedIdsContinuity(general.handedOut.selectedIds));
}
