import type { Fn, Optional } from '@aileron/declare';

import type { FieldNodeRecord } from '../../../../../structures/record';
import { captureChainError } from '../../chain/captureChainError';
import { enterFieldNodeChain } from '../../chain/enterFieldNodeChain';
import { exitFieldNodeChain } from '../../chain/exitFieldNodeChain';

/**
 * Run one public write inside the entry chain. A failure is rethrown at once inside an open batch, where the batch's
 * caller must see it, and is collected for the outer chain end otherwise.
 * @param node - Record the write was called on; refusals that precede the chain stay with the caller
 * @param write - The write; never called when the chain refuses the entry
 * @returns What the write returned; undefined when entry was refused or the failure was collected
 * @throws The write's failure inside a batch, and collected failures at the outer chain end
 */
export const runFieldNodeWrite = <Self extends FieldNodeRecord<Self>, Result>(
  node: Self,
  write: Fn<[], Result>,
): Optional<Result> => {
  if (!enterFieldNodeChain(node)) return undefined;
  try {
    return write();
  } catch (error) {
    if (node.rootNode.runtime.batchDepth) throw error;
    captureChainError(node.rootNode.runtime, error);
  } finally {
    exitFieldNodeChain(node);
  }
  return undefined;
};
