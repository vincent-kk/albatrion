import type { Portion } from '../../../../structures/state/types/portion';
import type { State } from '../../../../structures/state/types/state';
import { setStored } from '../cells/setStored';
import { journalWrite } from '../journal/journalWrite';
import { storeHidden } from './storeHidden';
import { markChanged } from '../cells/markChanged';

/**
 * Give the value of a row to its array, because no declaration that applies offers a field there. Nothing below it is a
 * field's source any more.
 * @param state - The state; journals the source and the mark, and queues what reads the address.
 * @param row - The representative occurrence of the row.
 * @param value - The value the array shows.
 * @param original - What the field held that showed the row before; it waits for a field to show there again.
 */
export function holdRow(
  state: State,
  row: number,
  value: unknown,
  original?: Portion,
): void {
  const slot = state.slot[row];
  storeHidden(state, row, undefined);
  if (value === undefined && !original) return;
  setStored(state, slot, value);
  if (!state.ownRows[slot]) {
    journalWrite(state, 'ownRows', slot);
    state.ownRows[slot] = true;
  }
  if (original) {
    journalWrite(state, 'unplaced', slot);
    state.unplaced[slot] = original;
  }
  if (state.live[state.parent[slot]]) markChanged(state, state.parent[slot]);
}
