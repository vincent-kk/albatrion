import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { State } from '../../../../../structures/state/types/state';
import { isReadable } from '../../../../../structures/state/utils/readings/isReadable';
import { journalWrite } from '../../../utils/journal/journalWrite';

/**
 * Protect the value a field appeared with until the input settles. A field that appeared without one stays open to the
 * rules. An object also remembers the undeclared keys it brought and a list its rows, because only those are protected.
 * @param state - The state after every appearing field took its value; journals `heldAt`.
 * @param id - A field that appeared.
 */
export function holdEntry(state: State, id: number): void {
  const slot = state.slot[id];
  const source = state.stored[slot];
  if (!isReadable(state, id, source)) return;
  journalWrite(state, 'heldAt', slot);
  state.heldAt[slot] = state.operation;
  // Every field of a load comes here, so `isContainer` is spelled out to spare its call.
  if (isPlainObject(source) || isArray(source))
    state.work.heldRecords.set(slot, source);
}
