import type { State } from '../../../../structures/state/types/state';
import { WRITE } from '../../constants/journalKinds';
import { truncateJournal } from './truncateJournal';

/**
 * Keep only the first write of every place in the journal. A rollback ends with that one whatever came after it, so a
 * settlement that changes the same places in thousands of waves needs memory for the places alone. Entries that
 * restore by a function stay, each at its turn among the others.
 * @param state - The state inside an operation; its journal columns are shortened.
 */
export function compactJournal(state: State): void {
  const { journalKind, journalColumn, journalAt, journalBefore } = state;
  const written = new Map<unknown[], Set<number>>();
  let kept = 0;
  for (let entry = 0; entry < journalKind.length; entry++) {
    const column = journalColumn[entry];
    const at = journalAt[entry];
    if (journalKind[entry] === WRITE) {
      const places = written.get(column) ?? new Set();
      if (places.has(at)) continue;
      written.set(column, places.add(at));
    }
    journalKind[kept] = journalKind[entry];
    journalColumn[kept] = column;
    journalAt[kept] = at;
    journalBefore[kept] = journalBefore[entry];
    kept++;
  }
  truncateJournal(state, kept, state.journalUndo.length);
}
