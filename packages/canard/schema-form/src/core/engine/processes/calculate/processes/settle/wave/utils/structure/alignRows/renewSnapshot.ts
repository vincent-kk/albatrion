import { CELL } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { buildOutput } from '../../../../../../structures/state/utils/readings/buildOutput';
import { isSameOutput } from '../../../../../../structures/state/utils/values/isSameOutput';
import { noteStaleOccurrence } from '../../../../utils/snapshot/noteStaleOccurrence';
import { readCell } from '../../publish/readCell';

/**
 * Let the snapshot hold the outputs and positions that nothing read until now, as if they had been published with the
 * rest of it: a condition decided in this step is about to read them there.
 * @param state - The state in the layout step; the next publication compares what changes here with the state.
 * @param ids - Containers and position cells, a child before its container and a container before its cells.
 */
export function renewSnapshot(state: State, ids: readonly number[]): void {
  const { snapshot } = state;
  const read = (id: number) => {
    if (state.kind[id] === CELL) return readCell(snapshot, id);
    return snapshot.live[id] ? buildOutput(snapshot, id) : undefined;
  };
  for (const id of ids) {
    const value = read(id);
    if (isSameOutput(snapshot.solved[id], value)) continue;
    noteStaleOccurrence(state, id);
    snapshot.solved[id] = value;
  }
}
