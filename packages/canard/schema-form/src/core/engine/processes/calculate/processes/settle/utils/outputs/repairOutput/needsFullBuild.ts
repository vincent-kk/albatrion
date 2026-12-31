import { isArray } from '@winglet/common-utils/filter';

import type { Twin } from '../../../../../structures/state/types/formerOutput';
import type { State } from '../../../../../structures/state/types/state';
import { readCachedExtras } from '../../../../../structures/state/utils/readings/readCachedExtras';
import { isReshaping } from './needsFullBuild/isReshaping';

/**
 * Tell whether a kept twin must be built again in full instead of patched from its children: an object whose stored
 * source is not the one its undeclared keys were read from; an array whose length is not its member count; an occurrence
 * that is not a child of the container (the container itself among them) or not a field; a child of an object whose
 * declared place is missing; a child of an array that is not the item at its position.
 * @param state - The state; reads `stored`, `extrasSrc`, `members`, `items`, `pos`, `parent`, `kind` and the children's
 *   declared placement.
 * @param id - A live container that keeps a twin (`repairOutput`).
 * @param twin - Its kept twin: an array for an array container, a plain object for an object container.
 * @param children - The occurrences whose places may have changed.
 * @returns True when the twin is built again with `buildOutput`.
 */
export function needsFullBuild(
  state: State,
  id: number,
  twin: Twin,
  children: Iterable<number>,
): boolean {
  if (isArray(twin)) {
    if (twin.length !== state.members[id]) return true;
  } else if (
    readCachedExtras(state, id, state.slot[id]) === undefined
  )
    return true;
  for (const child of children)
    if (isReshaping(state, id, twin, child)) return true;
  return false;
}
