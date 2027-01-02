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
  const place = state.journalUndo.length;
  state.journalUndo.push(undo);
  state.journalColumn.push(undefined);
  state.journalBefore.push(undefined);
  // Last: a rollback replays the records `journalAt` counts.
  state.journalAt.push(place);
}
