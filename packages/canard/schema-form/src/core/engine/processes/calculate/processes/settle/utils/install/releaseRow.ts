import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';
import { markChanged } from '../cells/markChanged';

/**
 * Let the source at the slot of a row belong to its field again. A position no declaration ever covers has none.
 * @param state - The state; journals the mark, and lets the array and the readers of the address see the change.
 * @param slot - The slot of the row.
 */
export function releaseRow(state: State, slot: number): void {
  if (!state.ownRows[slot] || state.template[slot].isUndeclared) return;
  journalWrite(state, 'ownRows', slot);
  state.ownRows[slot] = undefined;
  if (state.live[state.parent[slot]]) markChanged(state, state.parent[slot]);
}
