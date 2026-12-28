import type { State } from '../../../../structures/state/types/state';

/**
 * A copy of an array's item list taken before a whole install reassigns it, for `notifyItems` to compare occupants;
 * no copy when no position cell watches the array, so an unwatched array pays nothing.
 * @param state - The state; read only.
 * @param array - An array occurrence with an item template.
 * @returns The current item list copied, or undefined when the array has no `watch`.
 */
export function readWatchedItems(state: State, array: number): readonly number[] | undefined {
  return state.watch[state.slot[array]] === undefined ? undefined : state.items[array]!.slice();
}
