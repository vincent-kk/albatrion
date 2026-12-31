import type { State } from '../../../../structures/state/types/state';

/** What an array had before a whole install reassigns its items. */
export interface FormerItems {
  /** The items by position. */
  readonly items: readonly number[];
  /** How many of the items had a value (`State.members`). */
  readonly memberCount: number;
}

/**
 * A copy of an array's item list taken before a whole install reassigns it, for `notifyItems` to compare occupants;
 * no copy when no position cell watches the array, so an unwatched array pays nothing.
 * @param state - The state; read only.
 * @param array - An array occurrence with an item template.
 * @returns The current items and how many have a value, or undefined when the array has no `watch`.
 */
export function readWatchedItems(
  state: State,
  array: number,
): FormerItems | undefined {
  return state.watch[state.slot[array]] === undefined
    ? undefined
    : {
        items: state.items[array]!.slice(),
        memberCount: state.members[array],
      };
}
