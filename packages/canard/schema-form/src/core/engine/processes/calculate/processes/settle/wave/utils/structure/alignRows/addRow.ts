import type { State } from '../../../../../../structures/state/types/state';
import { activate } from '../../../../utils/instances/activate';
import { instantiateItem } from '../../../../utils/instances/instantiateItem';
import { extendSnapshot } from '../extendSnapshot';

/**
 * Make a row without a value. Its conditions read the snapshot of this step, which gets the row as well, and what the row
 * is the first to read.
 * @param state - The state in the layout step; queues the conditions and the layout of the row and empties
 *   `newlyReadContainers`.
 * @param array - The list.
 * @param position - The position of the row.
 * @returns The root of the row.
 */
export function addRow(state: State, array: number, position: number): number {
  const { layoutQueue } = state.work;
  const map = instantiateItem(state, array, position);
  extendSnapshot(state, map, 0);
  const graph = state.template[map[0]];
  activate(state, graph, map);
  layoutQueue.add(map[0]);
  return map[0];
}
