import { PHASE_INPUT } from '../../../../structures/state/constants/writePhase';
import type { State } from '../../../../structures/state/types/state';
import { enqueue } from '../queue/enqueue';
import { markRebind } from './markRebind';

/**
 * Rule P1a, R4, `notify(I, Δ)`: called once by each statement that assigns an array's item list. Every position cell
 * watching a position of Δ at this array is marked for a rebind from the level it watches it at. Δ is the positions
 * [from, to), restricted, when `before` is given, to those whose occupant differs from `before`; the positions or
 * the watched keys are visited, whichever are fewer, and nothing is visited when no cell watches the array. Being
 * the one call of every item list assignment, it also stamps the array's membership change (`State.itemsAt`).
 * @param state - The state; stamps `itemsAt` and marks cells through `markRebind`.
 * @param array - The array occurrence whose items were assigned.
 * @param from - The first position of Δ.
 * @param to - One past the last position of Δ.
 * @param before - The item list before the assignment, for a whole install that keeps the occupant of some positions.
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
  if (state.writePhase !== PHASE_INPUT) state.injections?.arrays.add(array);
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
