import { isPlainObject } from '@winglet/common-utils/filter';

import { OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { setObjectSource } from './setObjectSource';

/**
 * Give every object ancestor of an occurrence whose stored source is not a plain object a fresh empty object, so a
 * write below it has somewhere to land. A hidden ancestor is parked with the write. The walk stops at an array, whose item has a
 * place already, and is done once per parent until the source of some object or array changes.
 * @param state - The state; sets stored sources, or parks an empty object.
 * @param id - The occurrence the write installs at.
 */
export function createContainers(state: State, id: number) {
  const parent = state.parent[id];
  if (state.containersAt[parent] === state.containerRevision) return;
  let isParked = false;
  for (
    let up = parent;
    up >= 0 && state.kind[up] === OBJECT;
    up = state.parent[up]
  ) {
    const slot = state.slot[up];
    if (isPlainObject(state.stored[slot])) continue;
    if (state.live[up]) setObjectSource(state, up, {});
    else {
      isParked = true;
      if (!state.work.parkedValues.has(slot))
        state.work.parkedValues.set(slot, { value: {}, isPartial: true });
    }
  }
  // What is parked counts for one layout step only.
  if (parent >= 0 && !isParked)
    state.containersAt[parent] = state.containerRevision;
}
