import type { State } from '../../../../../structures/state/types/state';

/** The instances of a form that can be reached from its root. */
export interface InstanceTree {
  /** The instance map of each: the form, every row and every opened recursion. */
  readonly maps: readonly (readonly number[])[];
  /** Every occurrence of those instances. */
  readonly ids: ReadonlySet<number>;
}

/**
 * Walk the instances of a form from its root, through the rows its arrays list and the recursions its fields opened.
 * @param state - The settled form; read only.
 * @returns The instances found. An occurrence outside them has ended.
 */
export function readInstanceTree(state: State): InstanceTree {
  const maps: number[][] = [];
  const ids = new Set<number>();
  const open = [state.instanceMap[0]!];
  for (let map = open.pop(); map; map = open.pop()) {
    maps.push(map);
    for (const id of map.slice(0, state.template[map[0]!]!.count)) {
      if (state.instanceMap[id] !== map) {
        open.push(state.instanceMap[id]!);
        continue;
      }
      ids.add(id);
      for (const row of state.items[id] ?? [])
        open.push(state.instanceMap[row]!);
    }
  }
  return { maps, ids };
}
