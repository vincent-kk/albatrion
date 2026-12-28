import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';
import { setDataProperty } from '@winglet/common-utils/object';

import type { State } from '../../../../../../structures/state/types/state';

/**
 * Copy and patch a continuing branch, leaving insertion to the layout-ordered builder.
 * @param state - The form the wave read.
 * @param previous - The branch's prior projection.
 * @param reached - Child occurrences whose placed readings may differ.
 * @param place - Read the child's placed value.
 * @returns The patched branch, or undefined when its layout needs assembly.
 */
export function patchProjection(
  state: State,
  previous: unknown,
  reached: Set<number>,
  place: (state: State, child: number) => unknown,
): unknown {
  if (Array.isArray(previous)) {
    const result = previous.slice();
    for (const child of reached)
      result[state.pos[state.slot[child]]] = place(state, child);
    return result;
  }
  if (!isPlainObject(previous)) return undefined;
  const result = { ...previous };
  for (const child of reached) {
    const key = state.template[child].key[state.local[child]];
    const value = place(state, child);
    if (value === undefined) delete result[key];
    else if (hasOwnProperty(previous, key)) setDataProperty(result, key, value);
    else return undefined;
  }
  return result;
}
