import { isPlainObject } from '@winglet/common-utils/filter';

import {
  ARRAY,
  OBJECT,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { markChanged } from '../cells/markChanged';
import { setStored } from '../cells/setStored';
import { setMembers } from '../instances/setMembers';
import { setObjectSource } from './setObjectSource';

/**
 * Give every object ancestor of an occurrence whose stored source is not a plain object a fresh empty object, so a
 * write below it has somewhere to land. A hidden ancestor is parked with the write. A vacated prefix place on the way
 * becomes a member of its array, with the places before it as vacant members, and the array takes a list source when
 * it has none (`/t/1 = 3` on `['p']` gives `['p', 3]`, on no source `[undefined, 3]`). The walk stops at an array whose
 * member it reaches, or at any other non-object ancestor.
 * @param state - The state; sets stored sources and member counts, or parks an empty object.
 * @param id - The occurrence the write installs at.
 */
export function createContainers(state: State, id: number) {
  for (
    let at = id, up = state.parent[id];
    up >= 0;
    at = up, up = state.parent[up]
  ) {
    if (state.kind[up] === ARRAY) {
      const slot = state.slot[at];
      const position = state.pos[slot];
      if (position < state.members[up] || state.items[up]?.[position] !== slot)
        return;
      setMembers(state, up, position + 1);
      markChanged(state, up);
      if (!Array.isArray(state.stored[state.slot[up]]))
        setStored(state, state.slot[up], []);
      continue;
    }
    if (state.kind[up] !== OBJECT) return;
    const slot = state.slot[up];
    if (isPlainObject(state.stored[slot])) continue;
    if (state.live[up]) setObjectSource(state, up, {});
    else if (!state.work.parked.has(slot))
      state.work.parked.set(slot, { value: {}, isPartial: true });
  }
}
