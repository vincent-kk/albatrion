import type { State } from '../../../../structures/state/types/state';
import { copyOccurrence } from './copyOccurrence';

/**
 * Let the snapshot follow the state: from now on the conditions read the form as it is. Only what changed is copied.
 * @param state - The state between two layout steps; empties `staleOccurrences`.
 */
export function advanceSnapshot(state: State): void {
  const { snapshot, staleOccurrences } = state;
  for (const id of staleOccurrences.keys())
    if (id < state.live.length) copyOccurrence(state, id);
  staleOccurrences.clear();
  snapshot.work.rows.clear();
  for (const row of state.work.rows) snapshot.work.rows.add(row);
}
