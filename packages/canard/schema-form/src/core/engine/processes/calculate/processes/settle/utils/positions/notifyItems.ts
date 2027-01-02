import type { State } from '../../../../structures/state/types/state';
import type { FormerItems } from './readWatchedItems';

/**
 * Tell the position cells that an item list changed. Every statement that assigns one calls this once. A cell that watches a changed
 * position is marked for a rebind; the changed positions or the watched ones are visited, whichever are fewer, which saves 64 lookups
 * where a row goes before 64 others and only the first place is watched. Both are visited from the
 * first on, because the marks decide the order of calls, and an undone input puts the watched ones back in another order. Being the one
 * call of every assignment, it also stamps when the list changed (`State.itemsAt`).
 * @param state - The state; stamps `itemsAt` and the cells join `rebinds`.
 * @param array - The array occurrence whose items were assigned.
 * @param from - The first position that can have changed.
 * @param to - One past the last such position.
 * @param former - The list before the assignment, for a whole install, where a position that keeps its item is no change, unless the list
 *   gained or lost its value there: a path ends at a row without one (`takeStep`).
 */
export function notifyItems(
  state: State,
  array: number,
  from: number,
  to: number,
  former?: FormerItems,
): void {
  state.itemsAt[array] = state.operation;
  const watch = state.watch[state.slot[array]];
  if (watch === undefined || to <= from) return;
  const keys =
    to - from <= watch.size
      ? Array.from({ length: to - from }, (_, index) => from + index)
      : Int32Array.from(watch.keys()).sort();
  const items = state.items[array]!;
  for (const key of keys) {
    if (state.instrument?.positions) state.instrument.positions.watchLookups++;
    if (key < from || key >= to) continue;
    const cells = watch.get(key);
    if (
      cells === undefined ||
      (former !== undefined &&
        former.items[key] === items[key] &&
        key < former.memberCount === key < state.members[array])
    )
      continue;
    for (const cell of cells) state.rebinds.add(cell);
  }
}
