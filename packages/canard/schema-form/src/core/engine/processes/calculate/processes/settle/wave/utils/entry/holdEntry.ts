import { isPlainObject } from '@winglet/common-utils/filter';

import type { State } from '../../../../../structures/state/types/state';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { isReadable } from './isReadable';

/**
 * Protect the value a field appeared with until the input settles. A field that appeared without one stays open to the
 * rules. An object also remembers the undeclared keys it brought, because only those are protected.
 * @param state - The state after every appearing field took its value; journals `heldAt`.
 * @param id - A field that appeared.
 */
export function holdEntry(state: State, id: number): void {
  const slot = state.slot[id];
  const source = state.stored[slot];
  if (!isReadable(state, id, source)) return;
  journalWrite(state, state.heldAt, slot, state.heldAt[slot]);
  state.heldAt[slot] = state.operation;
  if (isPlainObject(source)) state.work.heldRecords.set(slot, source);
}
