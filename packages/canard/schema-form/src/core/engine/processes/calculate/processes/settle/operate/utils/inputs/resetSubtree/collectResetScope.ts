import { ARRAY, OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { resolveLiveItem } from '../../../../../../structures/state/utils/selections/resolveLiveItem';

/**
 * Collect a reset scope after the load has installed the resulting item positions.
 * @param state - The installed form.
 * @param id - The root occurrence of the reset.
 * @returns Its fields and installed item positions in traversal order.
 */
export function collectResetScope(state: State, id: number): number[] {
  const scope: number[] = [];
  // The scope is collected after the load, so it holds the items the original data recreated.
  const collect = (occurrence: number) => {
    scope.push(occurrence);
    if (state.kind[occurrence] === ARRAY) {
      if (state.template[occurrence].template[state.local[occurrence]] !== null)
        for (const item of state.items[occurrence]!) collect(resolveLiveItem(state, item));
      return;
    }
    if (state.kind[occurrence] !== OBJECT) return;
    const instanceMap = state.instanceMap[occurrence];
    for (const childOccurrence of state.template[occurrence].children[state.local[occurrence]]) collect(instanceMap[childOccurrence]);
  };
  collect(id);
  return scope;
}
