import type { ArrayOperation, FieldNodeRecord } from '../../../../structures/record';
import { settleFieldNodeItems } from '../../../calculate';
import { refuseDetachedWrite } from '../report/refuseDetachedWrite';
import { runFieldNodeWrite } from './utils/runFieldNodeWrite';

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
  if (refuseDetachedWrite(node)) return;
  return runFieldNodeWrite(node, () =>
    settleFieldNodeItems(node, CLEAR_OPERATION),
  );
};
