import { hasOwnProperty } from '@winglet/common-utils/lib';

import {
  ARRAY,
  LEAF,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { Twin } from '../../../../../../structures/state/types/formerOutput';
import type { State } from '../../../../../../structures/state/types/state';
import { ownsName } from '../../../../../../structures/state/utils/readings/ownsName';

/**
 * Tell whether a changed occurrence has lost the place a kept twin reserves for it.
 * @param state - The state.
 * @param container - The container that keeps the twin.
 * @param twin - The twin.
 * @param child - The changed occurrence.
 * @returns Whether the twin has to be built again for it.
 */
export function isReshaping(
  state: State,
  container: number,
  twin: Twin,
  child: number,
): boolean {
  const kind = state.kind[child];
  if (
    state.parent[child] !== container ||
    (kind !== LEAF && kind !== OBJECT && kind !== ARRAY)
  )
    return true;
  if (Array.isArray(twin))
    return (
      state.items[container]![state.pos[state.slot[child]]] !==
      state.slot[child]
    );
  const key = state.template[child].key[state.local[child]];
  // The object itself holds the value at the address of a hidden field.
  if (!state.live[child] && ownsName(state, container, key)) return true;
  return !hasOwnProperty(twin, key);
}
