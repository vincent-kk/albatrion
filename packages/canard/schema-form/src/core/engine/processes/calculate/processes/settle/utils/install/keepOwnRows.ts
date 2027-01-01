import type { State } from '../../../../structures/state/types/state';
import { setStored } from '../cells/setStored';

/**
 * Leave a list only the rows it has itself, as `divideRecord` leaves an object its own keys. A row that a declaration gave a field keeps
 * its value there for the list to return, and its place is empty.
 * @param state - The state; journals the source. The rows stay as they are.
 * @param list - A list whose source is an array.
 * @param readOwn - Reads what the list has itself at a place, undefined where a field has it.
 */
export function keepOwnRows(
  state: State,
  list: number,
  readOwn: (row: number, index: number) => unknown,
): void {
  const rows = state.items[list]!.slice(0, state.members[list]);
  setStored(state, state.slot[list], rows.map(readOwn));
}
