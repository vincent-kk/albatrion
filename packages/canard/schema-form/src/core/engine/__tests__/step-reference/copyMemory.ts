import { cloneLite } from '@winglet/common-utils/object';

import type { State } from './types';

/**
 * Copy working settlement memory without reconstructing opaque comparison inputs.
 * @param memory - Memory at a completed solution or commit.
 * @returns Independent keys, marks and predicate maps for another settlement.
 */
export function copyMemory(memory: State['memory']): State['memory'] {
  return {
    keys: new Map(
      Array.from(memory.keys, ([slot, key]) => [slot, cloneLite(key)]),
    ),
    marks: new Set(memory.marks),
    ...(memory.interactionPredicates && {
      interactionPredicates: new Map(
        Array.from(memory.interactionPredicates, ([slot, predicates]) => [
          slot,
          new Map(predicates),
        ]),
      ),
    }),
  };
}
