import { isPlainObject } from '@winglet/common-utils/filter';

import { OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { setObjectSource } from './setObjectSource';

/**
 * Give every object ancestor of an occurrence whose stored source is not a plain object a fresh empty object, so a
 * write below it has somewhere to land. A hidden ancestor is parked with the write. The walk stops at an array, whose item has a
 * place already.
 * @param state - The state; sets stored sources, or parks an empty object.
 * @param id - The occurrence the write installs at.
 */
export function createContainers(state: State, id: number) {
  for (let up = state.parent[id]; up >= 0; up = state.parent[up]) {
    if (state.kind[up] !== OBJECT) return;
    const slot = state.slot[up];
    if (isPlainObject(state.stored[slot])) continue;
    if (state.live[up]) setObjectSource(state, up, {});
    else if (!state.work.parked.has(slot))
      state.work.parked.set(slot, { value: {}, isPartial: true });
  }
}
