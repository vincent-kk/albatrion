import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';

/**
 * Note a container whose children the conditions of the open layout step could not all read, so that the others appear
 * with the next step, after the defaults this one supplies. A list has the rows of the list that showed at its address.
 * The fields of an object need no value, so only a value that is no object holds them back.
 * @param state - The state; `readExtents` gains the container.
 * @param id - A container that appears.
 * @param shown - What the form those conditions read showed at its address.
 */
export function noteReadExtent(state: State, id: number, shown: unknown): void {
  const { readExtents } = state.work;
  if (state.kind[id] === ARRAY) {
    const extent = isArray(shown) ? shown.length : 0;
    if (extent < state.items[id]!.length) readExtents.set(id, extent);
  } else if (
    state.kind[id] === OBJECT &&
    shown !== undefined &&
    !isPlainObject(shown)
  )
    readExtents.set(id, -1);
}
