import type { State } from '../../../../structures/state/types/state';
import { UNDO } from '../../constants/journalKinds';

/**
 * Append an entry that restores by calling a function: its column is `journalUndo` and its index is the function's
 * place there.
 * @param state - The state; one entry is appended to its journal columns and `undo` to `journalUndo`.
 * @param undo - Restores what the change about to be made alters; it journals nothing.
 */
export function journalCall(state: Pick<State, 'journalKind' | 'journalColumn' | 'journalAt' | 'journalBefore' | 'journalUndo'>, undo: () => void): void {
  state.journalKind.push(UNDO);
  state.journalColumn.push(state.journalUndo);
  state.journalAt.push(state.journalUndo.length);
  state.journalBefore.push(undefined);
  state.journalUndo.push(undo);
}
