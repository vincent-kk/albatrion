import type { State } from '../../../../structures/state/types/state';
import { OCCURRENCE_COLUMNS } from '../../../../structures/state/types/occurrenceTable';
import { replayEntry } from './replayEntry';
import { truncateJournal } from './truncateJournal';

/**
 * Put the occurrence table back as it was when the operation began: replay the whole journal backwards, then drop the
 * occurrences the operation created. A stamp that is not journaled keeps the number of the undone operation or
 * revision, which no later one repeats.
 * @param state - The state inside the failed operation; every journaled column is restored, every column is truncated
 * and the journal is emptied.
 * @param length - The occurrence count when the operation began.
 */
export function rollback(state: State, length: number) {
  for (let index = state.journalKind.length - 1; index >= 0; index--) replayEntry(state, index);
  truncateJournal(state, 0, 0);
  for (const name of OCCURRENCE_COLUMNS) {
    const column: unknown[] = state[name];
    if (column.length > length) column.length = length;
  }
}
