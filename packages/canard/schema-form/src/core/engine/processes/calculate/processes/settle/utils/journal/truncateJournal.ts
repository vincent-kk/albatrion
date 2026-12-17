import type { State } from '../../../../structures/state/types/state';

/**
 * Cut the journal back to its first `length` entries.
 * @param state - The state; its journal columns are truncated.
 * @param length - The entry count kept; at most the journal's length.
 * @param undoLength - The count of functions those entries hold in `journalUndo`.
 */
export function truncateJournal(state: State, length: number, undoLength: number): void {
  if (state.journalKind.length !== length) state.journalKind.length = length;
  if (state.journalColumn.length !== length) state.journalColumn.length = length;
  if (state.journalAt.length !== length) state.journalAt.length = length;
  if (state.journalBefore.length !== length) state.journalBefore.length = length;
  if (state.journalUndo.length !== undoLength) state.journalUndo.length = undoLength;
}
