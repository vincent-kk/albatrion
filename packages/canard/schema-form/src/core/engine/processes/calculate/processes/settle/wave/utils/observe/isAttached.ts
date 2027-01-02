import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../structures/state/utils/address/findLiveChild';

/**
 * Tell whether an occurrence belongs to the instance tree: each item root on its path is its array's member.
 * @param state - The state; reads the instance map, parents, array items and positions.
 * @param id - An occurrence id, including one of a removed or replaced item instance.
 * @returns False when an item root on the path has been dropped from its array.
 */
export function isAttached(state: State, id: number): boolean {
  for (
    let instanceMap = state.instanceMap[id][0];
    state.parent[instanceMap] >= 0;
    instanceMap = state.instanceMap[state.parent[instanceMap]][0]
  ) {
    const parent = state.parent[instanceMap];
    if (state.kind[parent] === ARRAY) {
      if (state.items[parent]?.[state.pos[instanceMap]] !== instanceMap)
        return false;
    } else if (
      findLiveChild(
        state,
        parent,
        state.template[instanceMap].key[state.local[instanceMap]],
      ) !== instanceMap
    )
      return false;
  }
  return true;
}
