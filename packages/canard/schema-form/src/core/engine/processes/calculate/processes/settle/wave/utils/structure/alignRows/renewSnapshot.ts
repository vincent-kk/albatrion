import type { State } from '../../../../../../structures/state/types/state';
import { buildOutput } from '../../../../../../structures/state/utils/readings/buildOutput';
import { isSameOutput } from '../../../../../../structures/state/utils/values/isSameOutput';
import { noteStaleOccurrence } from '../../../../utils/snapshot/noteStaleOccurrence';
import { readCell } from '../../publish/readCell';

/**
 * Let the snapshot hold the outputs and positions that nothing read until now, as if they had been published with the
 * rest of it: a condition decided in this step is about to read them there.
 * @param state - The state in the layout step; the next publication compares what changes here with the state.
 * @param containers - The containers, a child before its container.
 * @param cells - The position cells.
 */
export function renewSnapshot(
  state: State,
  containers: readonly number[],
  cells: readonly number[],
): void {
  const { snapshot } = state;
  const renew = (id: number, value: unknown) => {
    if (isSameOutput(snapshot.solved[id], value)) return;
    noteStaleOccurrence(state, id);
    snapshot.solved[id] = value;
  };
  for (const id of containers)
    renew(id, snapshot.live[id] ? buildOutput(snapshot, id) : undefined);
  for (const cell of cells) renew(cell, readCell(snapshot, cell));
}
