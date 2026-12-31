import { isPlainObject } from '@winglet/common-utils/filter';

import type { State } from '../../../../structures/state/types/state';
import { readOwnKeys } from './readOwnKeys';

/**
 * Copy the record of the keys an object owns, as the input left it so far.
 * @param state - The state; the copy joins `ownRecords`.
 * @param id - The object, whose record is the parked one while it is hidden.
 * @returns The copy, to be changed by the caller.
 */
export function copyOwnKeys(
  state: State,
  id: number,
): Record<string, unknown> {
  const slot = state.slot[id];
  const source = state.work.parkedValues.get(slot)?.value ?? state.stored[slot];
  // A divided record holds the object's own keys only, so none of them has to be looked at.
  const isDivided = isPlainObject(source) && state.ownRecords.has(source);
  const record = isDivided ? { ...source } : readOwnKeys(state, id, source);
  state.ownRecords.add(record);
  return record;
}
