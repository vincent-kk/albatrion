import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../structures/state/utils/address/findLiveChild';
import { findLayoutTwin } from '../../../../../structures/state/utils/selections/findLayoutTwin';
import { isKept } from '../../../utils/install/isKept';

/**
 * Tell whether giving a live field a value leaves the form as it is: the value is the field's own one, every field it
 * covers reads what it keeps, and the value brings no rows, because rows a caller writes are new ones even when they are equal.
 * @param state - The state before the write; read only.
 * @param id - The field.
 * @param value - The value, already copied on entry.
 * @returns True when the write has no effect.
 */
export function changesNothing(
  state: State,
  id: number,
  value: unknown,
): boolean {
  return isKept(state, id, value) && !bringsRows(state, id, value);
}
/** Tell whether a value has rows for the field or for an array below it. */
function bringsRows(state: State, id: number, value: unknown): boolean {
  // A field of another kind can show the list whole, and its rows begin with the declaration that gives them.
  if (isArray(value))
    return value.length > 0 && findLayoutTwin(state, id, ARRAY) >= 0;
  if (state.kind[id] !== OBJECT || !isPlainObject(value)) return false;
  return Object.keys(value).some((name) => {
    const child = findLiveChild(state, id, name);
    return child >= 0 && bringsRows(state, child, value[name]);
  });
}
