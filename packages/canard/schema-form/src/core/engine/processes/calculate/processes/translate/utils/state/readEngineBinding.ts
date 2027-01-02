import type { FieldNodeRecord } from '../../../../../../structures/record';
import type { EngineBinding } from '../../../../structures/binding/types/engineBinding';
import { readBoundEngine } from '../../../../structures/binding/utils/readBoundEngine';

/**
 * Read the binding required by a settlement entry.
 * @param root - Root prepared by form construction.
 * @returns Its engine and record mapping.
 * @throws Error when the caller bypassed form construction.
 */
export function readEngineBinding<Self extends FieldNodeRecord<Self>>(
  root: Self,
): EngineBinding<Self> {
  const state = readBoundEngine(root);
  if (!state) throw new Error('Settlement engine is not bound');
  return state;
}
