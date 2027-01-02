import type { State } from '../../../../structures/state/types/state';

/**
 * Let one occurrence of the snapshot hold what the state holds, in every column of `SNAPSHOT_COLUMNS`. The columns are
 * written out, because a loop over their names slows a chain of formulas by a tenth.
 * @param state - The state.
 * @param id - The occurrence.
 */
export function copyOccurrence(state: State, id: number): void {
  const { snapshot } = state;
  snapshot.live[id] = state.live[id];
  snapshot.solved[id] = state.solved[id];
  snapshot.stored[id] = state.stored[id];
  snapshot.ownRows[id] = state.ownRows[id];
  snapshot.members[id] = state.members[id];
}
