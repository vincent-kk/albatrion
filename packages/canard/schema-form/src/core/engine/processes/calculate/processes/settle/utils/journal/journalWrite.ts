import {
  JOURNALED_COLUMNS,
  type JournaledColumn,
} from '../../../../structures/state/constants/journaledColumns';
import type { State } from '../../../../structures/state/types/state';

/**
 * Save an entry that is about to change, so a rollback puts it back. An operation saves an entry once: a rollback ends
 * with the first value whatever came after it, and a settlement of thousands of waves keeps one record per place.
 * @param state - The state, before the change; its journal gains a record unless the operation saved the entry already.
 * @param column - The column about to be written.
 * @param at - The occurrence or address slot written.
 */
export function journalWrite(
  state: State,
  column: JournaledColumn,
  at: number,
): void {
  if (state.savedAt[at] !== state.operation) {
    state.savedAt[at] = state.operation;
    state.savedColumns[at] = 0;
  }
  const bit = JOURNALED_COLUMNS[column];
  if (state.savedColumns[at] & bit) return;
  state.savedColumns[at] |= bit;
  state.journalColumn.push(column);
  state.journalAt.push(at);
  state.journalBefore.push(state[column][at]);
}
