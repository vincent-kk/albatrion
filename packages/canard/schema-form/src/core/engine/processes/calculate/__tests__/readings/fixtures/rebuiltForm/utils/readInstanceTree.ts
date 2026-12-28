import type { InstanceMap } from '../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../structures/state/types/state';
import { readRegion } from '../../../../../structures/state/utils/address/readRegion';

/** The instances of a form that can be reached from its root. */
export interface InstanceTree {
  /** The instance map of each: the form, every row and every opened recursion. */
  readonly maps: readonly InstanceMap[];
  /** Every occurrence of those instances. */
  readonly ids: ReadonlySet<number>;
}

/**
 * Walk the instances of a form from its root, through the rows its arrays list and the recursions its fields opened.
 * @param state - The settled form; read only.
 * @returns The instances found. An occurrence outside them has ended.
 */
export function readInstanceTree(state: State): InstanceTree {
  const maps: InstanceMap[] = [];
  const ids = new Set<number>();
  const open = [state.instanceMap[0]!];
  for (let map = open.pop(); map; map = open.pop()) {
    maps.push(map);
    const { count } = state.contentTemplate[map[0]!]!;
    // The first coordinate of a region stands for the property that opened it, which the instance around it holds.
    const first = state.instanceMap[map[0]!] === map ? 0 : 1;
    for (const id of map.slice(first, count)) {
      ids.add(id);
      if (readRegion(state, id)) open.push(state.contentMap[id]);
      for (const row of state.items[id] ?? [])
        open.push(state.instanceMap[row]!);
    }
  }
  return { maps, ids };
}
