import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';

/**
 * Forget the originals that wait at an address for a row to move back: the value there, or the row it lies in, starts
 * over.
 * @param state - The state; journals `unplaced`.
 * @param slot - The slot of the address.
 */
export function clearUnplaced(state: State, slot: number): void {
  if (!state.unplaced[slot]) return;
  journalWrite(state, state.unplaced, slot, state.unplaced[slot]);
  state.unplaced[slot] = undefined;
}
