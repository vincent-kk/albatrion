import { hasOwnProperty } from '@winglet/common-utils/lib';

import {
  ARRAY,
  LEAF,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { readCachedExtras } from '../../../../../structures/state/utils/readings/readCachedExtras';

/**
 * Tell whether a kept twin must be built again in full instead of patched from its kids: an object whose stored
 * source is not the one its undeclared keys were read from; an array whose length is not its member count; a kid that
 * is not a child of the container (the container itself among them) or not a field; an object kid whose declared place
 * is missing; an array kid that is not the item at its position.
 * @param state - The state at commit; reads `stored`, `extrasSrc`, `members`, `items`, `pos`, `parent`, `kind` and the
 *   kids' declared placement.
 * @param occurrence - A live container that keeps a twin (`refreshTwin`).
 * @param twin - Its kept twin: an array for an array container, a plain object for an object container.
 * @param childOccurrences - The occurrences through which `listRebuilds` reached `p` in this commit.
 * @returns True when the twin is built again with `buildOutput`.
 */
export function needsFullBuild(
  state: State,
  occurrence: number,
  twin: Record<string, unknown> | unknown[],
  childOccurrences: readonly number[],
): boolean {
  if (Array.isArray(twin)) {
    if (twin.length !== state.members[occurrence]) return true;
  } else if (
    readCachedExtras(state, occurrence, state.slot[occurrence]) === undefined
  )
    return true;
  for (let childIndex = 0; childIndex < childOccurrences.length; childIndex++)
    if (isReshaping(state, occurrence, twin, childOccurrences[childIndex]))
      return true;
  return false;
}

/** Tell whether the changed occurrence has lost the place the twin reserves for it. */
function isReshaping(
  state: State,
  left: number,
  twin: Record<string, unknown> | unknown[],
  right: number,
): boolean {
  const kind = state.kind[right];
  if (
    state.parent[right] !== left ||
    (kind !== LEAF && kind !== OBJECT && kind !== ARRAY)
  )
    return true;
  if (Array.isArray(twin))
    return (
      state.items[left]![state.pos[state.slot[right]]] !== state.slot[right]
    );
  const key = state.template[right].key[state.local[right]];
  // The object itself holds the value at the address of a hidden field.
  if (
    !state.live[right] &&
    state.extrasList[state.slot[left]]?.some(([name]) => name === key)
  )
    return true;
  return !hasOwnProperty(twin, key);
}
