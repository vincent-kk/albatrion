import { isArray } from '@winglet/common-utils/filter';

import {
  ARRAY,
  OBJECT,
} from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../../structures/state/types/state';
import { findLayoutTwin } from '../../../../../../../structures/state/utils/selections/findLayoutTwin';
import { isContainer } from '../../../../../../../structures/state/utils/values/isContainer';

/**
 * Read the container that an address keeps, which a part is written into. A named field keeps it also while it does not show, and so does a
 * row that has its value and appears with the next layout step. A value the list shows at a row itself is not the field's.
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
  if (!isContainer(kept)) return undefined;
  const list =
    !state.live[id] && isArray(kept)
      ? findLayoutTwin(state, id, ARRAY)
      : -1;
  // What a hidden row keeps is its field's, so a part of the list does not bring it along.
  return list < 0
    ? kept
    : state.items[list]!.slice(0, state.members[list]).map(
        (row) => state.ownRows[state.slot[row]],
      );
}
