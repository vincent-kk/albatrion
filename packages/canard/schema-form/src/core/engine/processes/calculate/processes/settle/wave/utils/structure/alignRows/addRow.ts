import { CELL } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { activate } from '../../../../utils/instances/activate';
import { instantiateItem } from '../../../../utils/instances/instantiateItem';
import { copyOccurrence } from '../../../../utils/snapshot/copyOccurrence';
import { readCell } from '../../publish/readCell';
import { renewSnapshot } from './renewSnapshot';

/**
 * Make a row without a value. Its conditions read the snapshot of this step, which gets the row as well, and what the row
 * is the first to read.
 * @param state - The state in the layout step; queues the conditions and the layout of the row.
 * @param array - The list.
 * @param position - The position of the row.
 * @returns The root of the row.
 */
export function addRow(state: State, array: number, position: number): number {
  const { publishQueue, cellQueue, layoutQueue } = state.work;
  const [outputs, cells] = [publishQueue.size, cellQueue.size];
  const map = instantiateItem(state, array, position);
  if (publishQueue.size > outputs || cellQueue.size > cells)
    renewSnapshot(
      state,
      [...publishQueue].slice(outputs),
      [...cellQueue].slice(cells),
    );
  const graph = state.template[map[0]];
  for (let local = 0; local < graph.count; local++) {
    copyOccurrence(state, map[local]);
    if (graph.kind[local] === CELL)
      state.snapshot.solved[map[local]] = readCell(state.snapshot, map[local]);
  }
  activate(state, graph, map);
  layoutQueue.add(map[0]);
  return map[0];
}
