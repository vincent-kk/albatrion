import type { State } from '../../../../structures/state/types/state';
import { setStored } from '../cells/setStored';
import { journalWrite } from '../journal/journalWrite';
import { storeHidden } from './storeHidden';
import { touchRowReaders } from './touchRowReaders';

/**
 * Give the value of a row to its array, because no declaration that applies offers a field there. Nothing below it is a
 * field's source any more.
 * @param state - The state; journals the source and the mark, and queues what reads the address.
 * @param row - The representative occurrence of the row.
 * @param value - The value as it was written.
 */
export function holdRow(state: State, row: number, value: unknown): void {
  const slot = state.slot[row];
  storeHidden(state, row, undefined);
  if (value === undefined) return;
  setStored(state, slot, value);
  if (!state.ownRows[slot]) {
    journalWrite(state, state.ownRows, slot, undefined);
    state.ownRows[slot] = true;
  }
  touchRowReaders(state, slot, undefined, value);
}
