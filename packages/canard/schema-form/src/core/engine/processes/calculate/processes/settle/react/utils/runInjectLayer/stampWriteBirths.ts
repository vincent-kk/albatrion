import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import type { State } from '../../../../../structures/state/types/state';
import type { ReactionAncestry } from '../../../../../structures/state/types/reactionLineage';

/**
 * Stamp the addressed place and any supplied declared descendants created by this write (MODEL 289).
 * Omitted descendants take the Solve's joined ancestry.
 * @param state - The state after installing this write.
 * @param id - Address reached by the write.
 * @param value - The supplied portion.
 * @param ancestry - The write's charge.
 */
export function stampWriteBirths(state: State, id: number, value: unknown, ancestry: ReactionAncestry): void {
  const injectionState = state.injections!;
  for (let current = id; injectionState.births.has(current) && !injectionState.ancestry.has(current); current = state.parent[current])
    injectionState.ancestry.set(current, ancestry);
  if (Array.isArray(value) && state.items[id]) {
    state.items[id]!.forEach((child, position) => {
      if (position in value) stampWriteBirths(state, child, value[position], ancestry);
    });
  } else if (isPlainObject(value)) {
    for (const [key, list] of state.template[id].childByKey[state.local[id]] ?? []) {
      const supplied = getOwnProperty(value, key);
      if (supplied !== undefined) stampWriteBirths(state, state.instanceMap[id][list[0]], supplied, ancestry);
    }
  }
}
