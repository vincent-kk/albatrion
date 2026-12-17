import type { State } from '../../../../structures/state/types/state';

/**
 * Append an entry that restores by calling a function: its column is `journalUndo` and its index is the function's
 * place there.
 * @param state - The state; one entry is appended to its journal columns and `undo` to `journalUndo`.
 * @param kind - `UNDO`, `SOURCE` or `ASIDE` (constants/journalKinds): which checkpoint replays it.
 * @param undo - Restores what the change about to be made alters; it journals nothing.
 */
export function journalCall(state: State, kind: number, undo: () => void): void {
  state.journalKind.push(kind);
  state.journalColumn.push(state.journalUndo);
  state.journalAt.push(state.journalUndo.length);
  state.journalBefore.push(undefined);
  state.journalUndo.push(undo);
}
