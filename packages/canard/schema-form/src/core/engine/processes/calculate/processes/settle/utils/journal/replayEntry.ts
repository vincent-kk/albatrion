import { WRITE } from '../../constants/journalKinds';
import type { State } from '../../../../structures/state/types/state';

/**
 * Read a journal entry back and undo it: a write entry puts its earlier value back, any other entry calls its function.
 * @param state - The state; the entry's column, or what its function restores, changes. The entry is not removed.
 * @param index - An index below the journal's length.
 */
export function replayEntry(state: State, index: number): void {
  const at = state.journalAt[index];
  if (state.journalKind[index] === WRITE) state.journalColumn[index][at] = state.journalBefore[index];
  else state.journalUndo[at]();
}
