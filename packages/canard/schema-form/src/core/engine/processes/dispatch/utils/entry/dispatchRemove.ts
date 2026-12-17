import {
  ARRAY_METHOD_REMOVE,
} from '@/schema-form/core/engine/foundations/constants/arrayMethod';

import type { FieldNodeRecord } from '../../../../structures/record';
import { settleFieldNodeItems } from '../../../calculate';
import { refuseDetachedWrite } from '../report/refuseDetachedWrite';
import { runFieldNodeWrite } from './utils/runFieldNodeWrite';

/**
 * Remove an array within the public entry chain; refused feedback does no work.
 * @param node - Array host or a record whose arrange slot throws on non-array use
 * @param index - Integer position in the current array
 * @returns Removed value; undefined when entry is refused
 * @throws Non-array or settlement failures at the outer chain end
 */
export const dispatchRemove = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  index: number,
): unknown => {
  if (refuseDetachedWrite(node)) return;
  return runFieldNodeWrite(node, () =>
    settleFieldNodeItems(node, { kind: ARRAY_METHOD_REMOVE, index }),
  );
};
