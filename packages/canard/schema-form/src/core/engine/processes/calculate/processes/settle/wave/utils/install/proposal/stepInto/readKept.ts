import {
  ARRAY,
  OBJECT,
} from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../../structures/state/types/state';
import { isContainer } from '../../../../../../../structures/state/utils/values/isContainer';

/**
 * Read the container that an address keeps, which a part is written into. A named field keeps it also while it does not show, and so does a
 * row that has its value and appears with the next layout step. A value the list shows at a row itself is not the field's. Nothing is
 * read below the container, so that a part costs the same in a list of any length (`listOwnRows` for the whole of one).
 * @param state - The form as the wave found it; read only.
 * @param id - The field.
 * @returns The object or the list, or undefined where the address keeps none.
 */
export function readKept(state: State, id: number): unknown {
  const parent = state.parent[id];
  const hasValue =
    state.live[id] ||
    state.kind[parent] === OBJECT ||
    (state.kind[parent] === ARRAY && state.live[parent]);
  const kept = hasValue ? state.stored[state.slot[id]] : undefined;
  return isContainer(kept) ? kept : undefined;
}
