import { isArray } from '@winglet/common-utils/filter';

import type { State } from '../../../../structures/state/types/state';
import { setStored } from '../cells/setStored';

/**
 * Leave a list only the rows it has itself, as `divideRecord` leaves an object its own keys. A row that a declaration gave a field keeps
 * its value there for the list to return, and its place is empty.
 * @param state - The state; journals the source. The rows stay as they are.
 * @param list - A list whose source is an array.
 */
export function keepOwnRows(state: State, list: number): void {
  const slot = state.slot[list];
  if (!isArray(state.stored[slot])) return;
  const rows = state.items[list]!.slice(0, state.members[list]);
  setStored(
    state,
    slot,
    rows.map((row) => state.ownRows[state.slot[row]]),
  );
}
