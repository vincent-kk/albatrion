import { RankedIndexHeap } from '@winglet/common-utils/lib';

import type { SettlementWork } from '../../../structures/state/types/settlementWork';

/**
 * List the conditions and selections that wait to be decided.
 * @param work - The work of a settlement; read only.
 * @returns Their occurrences in heap order, ended ones included.
 * @throws Error when the queue is another structure, which a check would take for an empty one.
 */
export function listWaitingConditions({ heap }: SettlementWork): number[] {
  if (heap instanceof RankedIndexHeap) return heap.toArray();
  throw new Error('no ranked heap');
}
