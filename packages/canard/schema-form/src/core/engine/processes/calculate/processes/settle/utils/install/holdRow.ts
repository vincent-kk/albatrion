import type { State } from '../../../../structures/state/types/state';
import { markChanged } from '../cells/markChanged';
import { journalWrite } from '../journal/journalWrite';

/**
 * Let an array have a value itself at a row, or have none there any more. What a field keeps at the row stays.
 * @param state - The state; journals the value and marks the array, whose output shows it.
 * @param row - An occurrence of the row.
 * @param value - The value the array shows while no field does; undefined ends it.
 */
export function holdRow(state: State, row: number, value: unknown): void {
  const slot = state.slot[row];
  if (Object.is(state.ownRows[slot], value)) return;
  journalWrite(state, 'ownRows', slot);
  state.markSource(state, slot);
  state.ownRows[slot] = value;
  const array = state.parent[slot];
  if (state.live[array]) markChanged(state, array);
  // Another type can show there, whose source is the list.
  else state.readingCandidates?.add(array);
}
