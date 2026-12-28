import { SNAPSHOT_COLUMNS } from '../../../../structures/state/constants/snapshotColumns';
import type { State } from '../../../../structures/state/types/state';
import { OCCURRENCE_COLUMNS } from '../../../../structures/state/types/occurrenceTable';
import { clearJournal } from './clearJournal';
import { replayEntry } from './replayEntry';

/**
 * Put the occurrence table back as it was when the operation began: replay the whole journal backwards, then drop the
 * occurrences the operation created. A stamp that is not journaled keeps the number of the undone operation, revision,
 * observation or container revision, which no later one repeats.
 * @param state - The state inside the failed operation; every journaled column is restored, every column is truncated
 * and the journal is emptied.
 * @param length - The occurrence count when the operation began.
 */
export function rollback(state: State, length: number) {
  for (let index = state.journalAt.length - 1; index >= 0; index--) replayEntry(state, index);
  clearJournal(state);
  for (const name of OCCURRENCE_COLUMNS) {
    const column: unknown[] = state[name];
    if (column.length > length) column.length = length;
  }
  for (const name of SNAPSHOT_COLUMNS) {
    const column: unknown[] = state.snapshot[name];
    if (column.length > length) column.length = length;
  }
}
