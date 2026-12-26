import type { State } from '../../../../structures/state/types/state';
import { enqueue } from '../queue/enqueue';
import { markRebind } from './markRebind';

/**
 * Tell the position cells that an item list changed. Every statement that assigns one calls this once. A cell that
 * watches a changed position is marked for a rebind from the level it watches the array at; the changed positions or the
 * watched ones are visited, whichever are fewer. Being the one call of every assignment, it also stamps when the list
 * changed (`State.itemsAt`).
 * @param state - The state; stamps `itemsAt` and marks cells through `markRebind`.
 * @param array - The array occurrence whose items were assigned.
 * @param from - The first position that can have changed.
 * @param to - One past the last such position.
 * @param before - The item list before the assignment, for a whole install, where positions that keep
 *   their item are no change.
 */
export function notifyItems(
  state: State,
  array: number,
  from: number,
  to: number,
  before?: readonly number[],
): void {
  state.itemsAt[array] = state.operation;
  state.injections?.dirty.add(array);
  state.injections?.arrays.add(array);
  if (state.graph.hasRecursiveLayout && state.extReaders[array])
    for (const occurrence of state.extReaders[array])
      enqueue(state, occurrence);
  const watch = state.watch[array];
  if (watch === undefined || to <= from) return;
  const keys =
    to - from <= watch.size
      ? Array.from({ length: to - from }, (_, index) => from + index)
      : [...watch.keys()];
  const items = state.items[array]!;
  for (const key of keys) {
    if (state.instrument?.positions) state.instrument.positions.watchLookups++;
    if (key < from || key >= to) continue;
    const cells = watch.get(key);
    if (
      cells === undefined ||
      (before !== undefined && before[key] === items[key])
    )
      continue;
    for (let cellIndex = 0; cellIndex < cells.length; cellIndex += 2)
      markRebind(state, cells[cellIndex], cells[cellIndex + 1]);
  }
}
