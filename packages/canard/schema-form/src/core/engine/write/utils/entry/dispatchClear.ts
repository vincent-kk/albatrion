import type { ArrayOperation, FieldNodeRecord } from '../../../record';
import { settleFieldNodeItems } from '../../../settle';
import { captureChainError } from '../chain/captureChainError';
import { enterFieldNodeChain } from '../chain/enterFieldNodeChain';
import { exitFieldNodeChain } from '../chain/exitFieldNodeChain';
import { resolveHeldWriteNode } from '../report/resolveHeldWriteNode';

/** Array operation that empties the array. */
const CLEAR_OPERATION: ArrayOperation = { kind: 'clear' };

/**
 * Clear an array within the public entry chain; refused feedback does no work.
 * @param node - Array host or a record whose arrange slot throws on non-array use
 * @returns Undefined after clearing or a no-op; undefined when entry is refused
 * @throws Non-array or settlement failures at the outer chain end
 */
export const dispatchClear = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): unknown => {
  const current = resolveHeldWriteNode(node);
  if (!current) return;
  if (!enterFieldNodeChain(current)) return;
  try {
    return settleFieldNodeItems(current, CLEAR_OPERATION);
  } catch (error) {
    if (current.rootNode.runtime.batchDepth) throw error;
    captureChainError(current.rootNode.runtime, error);
  } finally {
    exitFieldNodeChain(current);
  }
  return undefined;
};
