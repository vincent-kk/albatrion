import {
  ARRAY_METHOD_UPDATE,
} from '@/schema-form/core/engine/foundations/constants/arrayMethod';

import type { FieldNodeRecord } from '../../../../structures/record';
import { settleFieldNodeItems } from '../../../calculate';
import { captureChainError } from '../chain/captureChainError';
import { enterFieldNodeChain } from '../chain/enterFieldNodeChain';
import { exitFieldNodeChain } from '../chain/exitFieldNodeChain';
import { refuseDetachedWrite } from '../report/refuseDetachedWrite';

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
  if (refuseDetachedWrite(node)) return;
  if (!enterFieldNodeChain(node)) return;
  try {
    return settleFieldNodeItems(node, { kind: ARRAY_METHOD_UPDATE, index, value });
  } catch (error) {
    if (node.rootNode.runtime.batchDepth) throw error;
    captureChainError(node.rootNode.runtime, error);
  } finally {
    exitFieldNodeChain(node);
  }
  return undefined;
};
