import { rejectArrayOperation } from '../../../../behaviors';
import type { ArrayOperation, FieldNodeRecord } from '../../../../record';

/**
 * Refuse an array verb on a record of a plain form, which has no array branch (ARRAY_METHOD_ON_NON_ARRAY, decided
 * before any operation from the record's kinds: plan-3 section 5, codes).
 * @param node - The record the verb addressed.
 * @param edit - The verb.
 * @returns The refusal's result.
 */
export function settleFieldNodeItems<Self extends FieldNodeRecord<Self>>(node: Self, edit: ArrayOperation): unknown {
  return rejectArrayOperation(node, edit);
}
