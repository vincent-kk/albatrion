import type { EngineState } from '../../../../structures/state/types/engineState';
import { compareNumberLists } from '../../../../../../foundations/utils/compute/compareNumberLists';
import { toOccurrenceRef } from './toOccurrenceRef';

/**
 * Sort items in the layout recorded by the last committed child links and positions.
 * @param engineState - Holds the earlier readings until the outcome is collected.
 * @param items - Items associated with preceding lifetimes.
 * @param readRef - Reads the preceding lifetime or -1 for an item without one.
 * @returns Items in preceding preorder, followed by unbound items in input order.
 */
export function orderPreviousLayout<Item>(engineState: EngineState, items: readonly Item[], readRef: (item: Item) => number): Item[] {
  const keyed = items.map((item) => ({ item, key: previousLayoutKey(engineState, readRef(item)) }));
  return keyed.sort((left, right) => compareNumberLists(left.key, right.key)).map(({ item }) => item);
}

/**
 * Build a key from the preceding positions and published property order, even for detached diagnostic rows.
 * @param engineState - The engine whose readings still describe the preceding layout.
 * @param ref - A published lifetime, or -1 for an unbound occurrence.
 * @returns The root-first layout key, with unbound occurrences after that layout.
 */
function previousLayoutKey(engineState: EngineState, ref: number): number[] {
  if (ref < 0) return [Infinity];
  const key: number[] = [];
  for (let child = toOccurrenceRef(ref), reading = engineState.readings.get(child); reading?.parentRef !== undefined; reading = engineState.readings.get(child)) {
    const segment = reading.segments.at(-1);
    key.push(typeof segment === 'number' ? segment : engineState.readings.get(reading.parentRef)?.childRefs?.indexOf(child) ?? -1);
    child = reading.parentRef;
  }
  return key.reverse();
}
