import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { readDefault } from './readDefault';

/**
 * Read the default a field takes when it appears without a value: its own, or the portion for its address inside the
 * default of the nearest enclosing field that states one.
 * @param state - The state; reads the selected declarations.
 * @param id - A field that appears.
 * @returns The default, or undefined when no declaration offers one.
 */
export function readEntryDefault(state: State, id: number): unknown {
  const own = readDefault(state, id);
  const parent = state.parent[id];
  if (
    own !== undefined ||
    parent < 0 ||
    !state.template[parent].hasDefaultAround
  )
    return own;
  const outer = readEntryDefault(state, parent);
  if (state.kind[parent] === ARRAY)
    return isArray(outer) ? outer[state.pos[state.slot[id]]] : undefined;
  return isPlainObject(outer)
    ? getOwnProperty(outer, state.template[id].key[state.local[id]])
    : undefined;
}
