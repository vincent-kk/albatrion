import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import { ARRAY, VIRTUAL } from '../../../graph/constants/occurrenceKinds';
import type { State } from '../../types/state';
import { isEmptyOutput } from '../values/isEmptyOutput';
import { readPlaceholder } from '../values/readPlaceholder';

/**
 * The value a container's output places for one child (`pub` of rule P1a): under an array, the item's solved value,
 * or its placeholder when that is absent or `''`; under an object, the solved value, absent (undefined) when it is
 * undefined, `''` or an empty container (`omitEmpty`). `buildOutput` assembles every container from it.
 * @param state - The state; reads `solved` and the parent's kind.
 * @param child - A child occurrence of a live container (an array item root or a declared child of an object).
 * @param read - The frozen projection's local reading, when the live Solve columns are not the source.
 * @returns The placed value; undefined for a child an object omits.
 */
export function placeChild(state: State, child: number, read?: (child: number) => unknown): unknown {
  if (state.kind[child] === VIRTUAL) return undefined;
  const childValue = read ? read(child) : state.solved[child];
  if (state.kind[state.parent[child]] === ARRAY)
    return childValue !== undefined && childValue !== EMPTY_STRING ? childValue : readPlaceholder(state.template[child].ntype[state.local[child]]);
  return childValue === EMPTY_STRING || (typeof childValue === 'object' && childValue !== null && isEmptyOutput(childValue)) ? undefined : childValue;
}
