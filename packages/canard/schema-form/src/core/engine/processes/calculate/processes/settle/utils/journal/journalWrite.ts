import {
  JOURNALED_COLUMNS,
  type JournaledColumn,
} from '../../../../structures/state/constants/journaledColumns';
import { SNAPSHOT_BITS } from '../../../../structures/state/constants/snapshotColumns';
import type { State } from '../../../../structures/state/types/state';
import { noteStaleOccurrence } from '../snapshot/noteStaleOccurrence';

/**
 * Save an entry that is about to change, so a rollback puts it back. An operation saves an entry once: a rollback ends
 * with the first value whatever came after it, and a settlement of thousands of waves keeps one record per place.
 * @param state - The state, before the change; its journal gains a record unless the operation saved the entry already.
 * @param column - The column about to be written.
 * @param at - The occurrence or address slot written.
 * @param names - The names a write to a stored record changes, from a writer that keeps every other one.
 */
export function journalWrite(
  state: State,
  column: JournaledColumn,
  at: number,
  names: 'every' | readonly string[] = 'every',
): void {
  const bit = JOURNALED_COLUMNS[column];
  if (bit & SNAPSHOT_BITS)
    noteStaleOccurrence(state, at, column === 'stored' ? names : undefined);
  if (state.savedAt[at] !== state.operation) {
    state.savedAt[at] = state.operation;
    state.savedColumns[at] = 0;
  }
  if (state.savedColumns[at] & bit) return;
  state.savedColumns[at] |= bit;
  state.journalColumn.push(column);
  state.journalBefore.push(state[column][at]);
  // Last: a rollback replays the records `journalAt` counts.
  state.journalAt.push(at);
}
