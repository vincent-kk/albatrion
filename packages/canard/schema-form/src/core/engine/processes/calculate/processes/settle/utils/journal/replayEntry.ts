import { WRITE } from '../../constants/journalKinds';
import type { State } from '../../../../structures/state/types/state';
import { undoEntry } from './undoEntry';

/**
 * Read journal entry `i` back and undo it: a write entry restores its earlier value through `undoEntry`, any other
 * entry calls its function.
 * @param state - The state; the entry's column, or what its function restores, changes. The entry is not removed.
 * @param index - An index below the journal's length.
 */
export function replayEntry(state: State, index: number): void {
  const at = state.journalAt[index];
  if (state.journalKind[index] === WRITE) undoEntry(state, state.journalColumn[index], at, state.journalBefore[index]);
  else state.journalUndo[at]();
}
