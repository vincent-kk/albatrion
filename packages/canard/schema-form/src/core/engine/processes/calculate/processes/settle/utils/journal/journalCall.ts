import type { State } from '../../../../structures/state/types/state';

/**
 * Append a journal record that restores by calling a function. It has no column, and its index is the function's place in
 * `journalUndo`.
 * @param state - The state; its journal gains the record.
 * @param undo - Restores what the change about to be made alters; it journals nothing.
 */
export function journalCall(
  state: Pick<
    State,
    'journalColumn' | 'journalAt' | 'journalBefore' | 'journalUndo'
  >,
  undo: () => void,
): void {
  state.journalColumn.push(undefined);
  state.journalAt.push(state.journalUndo.length);
  state.journalBefore.push(undefined);
  state.journalUndo.push(undo);
}
