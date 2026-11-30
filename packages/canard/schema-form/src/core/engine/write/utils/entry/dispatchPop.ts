import type { ArrayOperation, FieldNodeRecord } from '../../../record';
import { settleFieldNodeItems } from '../../../settle';
import { captureChainError } from '../chain/captureChainError';
import { enterFieldNodeChain } from '../chain/enterFieldNodeChain';
import { exitFieldNodeChain } from '../chain/exitFieldNodeChain';
import { resolveHeldWriteNode } from '../report/resolveHeldWriteNode';

/** Array operation that removes the last item of the array. */
const POP_OPERATION: ArrayOperation = { kind: 'pop' };

/**
 * Pop an array within the public entry chain; refused feedback does no work.
 * @param node - Array host or a record whose arrange slot throws on non-array use
 * @returns Removed value; undefined when entry is refused
 * @throws Non-array or settlement failures at the outer chain end
 */
export const dispatchPop = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): unknown => {
  const current = resolveHeldWriteNode(node);
  if (!current) return;
  if (!enterFieldNodeChain(current)) return;
  try {
    return settleFieldNodeItems(current, POP_OPERATION);
  } catch (error) {
    if (current.rootNode.runtime.batchDepth) throw error;
    captureChainError(current.rootNode.runtime, error);
  } finally {
    exitFieldNodeChain(current);
  }
  return undefined;
};
