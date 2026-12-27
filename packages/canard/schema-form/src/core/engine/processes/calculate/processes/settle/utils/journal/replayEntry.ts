import type { State } from '../../../../structures/state/types/state';
import { noteStaleOccurrence } from '../snapshot/noteStaleOccurrence';

/**
 * Undo one journal record: put the earlier value back into its column, or call its function.
 * @param state - The state; what the record saved changes. The record is not removed.
 * @param index - An index below the journal's length.
 */
export function replayEntry(state: State, index: number): void {
  const at = state.journalAt[index];
  const name = state.journalColumn[index];
  if (name === undefined) return state.journalUndo[at]();
  const column: unknown[] = state[name];
  column[at] = state.journalBefore[index];
  noteStaleOccurrence(state, at, 'every');
}
