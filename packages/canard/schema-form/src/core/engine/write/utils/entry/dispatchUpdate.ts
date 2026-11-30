import type { FieldNodeRecord } from '../../../record';
import { settleFieldNodeItems } from '../../../settle';
import { captureChainError } from '../chain/captureChainError';
import { enterFieldNodeChain } from '../chain/enterFieldNodeChain';
import { exitFieldNodeChain } from '../chain/exitFieldNodeChain';
import { resolveHeldWriteNode } from '../report/resolveHeldWriteNode';

/**
 * Update an array within the public entry chain; refused feedback does no work.
 * @param node - Array host or a record whose arrange slot throws on non-array use
 * @param index - Integer position in the current array
 * @param value - Caller input for the new or updated position
 * @returns Updated value, or undefined for an invalid position; undefined when entry is refused
 * @throws Non-array or settlement failures at the outer chain end
 */
export const dispatchUpdate = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  index: number,
  value: unknown,
): unknown => {
  const current = resolveHeldWriteNode(node);
  if (!current) return;
  if (!enterFieldNodeChain(current)) return;
  try {
    return settleFieldNodeItems(current, { kind: 'update', index, value });
  } catch (error) {
    if (current.rootNode.runtime.batchDepth) throw error;
    captureChainError(current.rootNode.runtime, error);
  } finally {
    exitFieldNodeChain(current);
  }
  return undefined;
};
