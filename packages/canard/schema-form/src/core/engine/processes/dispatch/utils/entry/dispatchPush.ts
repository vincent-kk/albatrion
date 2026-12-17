import { ARRAY_METHOD_PUSH } from '@/schema-form/core/engine/foundations/constants/arrayMethod';

import type { FieldNodeRecord } from '../../../../structures/record';
import { settleFieldNodeItems, readArrayLength } from '../../../calculate';
import { refuseDetachedWrite } from '../report/refuseDetachedWrite';
import { runFieldNodeWrite } from './utils/runFieldNodeWrite';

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
  if (refuseDetachedWrite(node)) return readArrayLength(node);
  const length = runFieldNodeWrite(node, () =>
    settleFieldNodeItems(node, { kind: ARRAY_METHOD_PUSH, value }),
  );
  return typeof length === 'number' ? length : readArrayLength(node);
};
