import type { FieldNodeRecord } from '../../../../structures/record';
import { publishSettlementEvents } from '../../../calculate';
import { exitFailedFieldNodeChain } from './exitFailedFieldNodeChain';
import { exitFieldNodeChain } from './exitFieldNodeChain';

/**
 * Close one batch level; the outermost level publishes what its members settled, then leaves the chain.
 * @param root - Root that owns the open chain, after any adoption during the batch
 * @param entry - Entry the batch entered the chain through
 * @returns Nothing; the chain delivers when this was its outermost entry
 * @throws The publication's failure, or the failures collected by the chain
 */
export const closeFieldNodeBatch = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  entry: Self,
): void => {
  const runtime = root.runtime;
  runtime.batchDepth = (runtime.batchDepth ?? 1) - 1;
  try {
    if (!runtime.batchDepth) publishSettlementEvents(root);
  } catch (error) {
    exitFailedFieldNodeChain(entry, error);
  }
  exitFieldNodeChain(entry);
};
