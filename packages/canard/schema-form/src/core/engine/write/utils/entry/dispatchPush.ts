import type { FieldNodeRecord } from '../../../record';
import { settleFieldNodeItems, readArrayLength } from '../../../settle';
import { captureChainError } from '../chain/captureChainError';
import { enterFieldNodeChain } from '../chain/enterFieldNodeChain';
import { exitFieldNodeChain } from '../chain/exitFieldNodeChain';
import { resolveHeldWriteNode } from '../report/resolveHeldWriteNode';

/**
 * Push an array within the public entry chain; refused feedback does no work.
 * @param node - Array host or a record whose arrange slot throws on non-array use
 * @param value - Caller input for the new or updated position
 * @returns Length after the call: the settled length, or the unchanged current length when entry is refused or a nested call fails
 * @throws Non-array or settlement failures at the outer chain end
 */
export const dispatchPush = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  value?: unknown,
): number => {
  const current = resolveHeldWriteNode(node);
  if (!current) return readArrayLength(node);
  if (!enterFieldNodeChain(current)) return readArrayLength(current);
  try {
    const length = settleFieldNodeItems(current, { kind: 'push', value });
    if (typeof length === 'number') return length;
  } catch (error) {
    if (current.rootNode.runtime.batchDepth) throw error;
    captureChainError(current.rootNode.runtime, error);
  } finally {
    exitFieldNodeChain(current);
  }
  return readArrayLength(current);
};
