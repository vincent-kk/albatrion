import { isPlainObject } from '@winglet/common-utils/filter';

import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../structures/state/utils/address/findLiveChild';
import { isMisfit } from '../../../../../structures/state/utils/readings/isMisfit';
import { isOwnValue } from '../../../../../structures/state/utils/readings/isOwnValue';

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
  return (
    isOwnValue(state, id, value) &&
    !bringsRows(state, id, value) &&
    !keepsUnread(state, id)
  );
}
/** Tell whether the field, or a live one below it, keeps a source it cannot read, which the write would end. */
function keepsUnread(state: State, id: number): boolean {
  if (isMisfit(state, id)) return true;
  if (state.kind[id] !== OBJECT) return false;
  const map = state.contentMap[id];
  return state.contentTemplate[id].children[state.contentLocal[id]].some(
    (child) => keepsUnread(state, map[child]),
  );
}
/** Tell whether a value has rows for the field or for an array below it. */
function bringsRows(state: State, id: number, value: unknown): boolean {
  if (state.kind[id] === ARRAY) return Array.isArray(value) && value.length > 0;
  if (state.kind[id] !== OBJECT || !isPlainObject(value)) return false;
  return Object.keys(value).some((name) => {
    const child = findLiveChild(state, id, name);
    return child >= 0 && bringsRows(state, child, value[name]);
  });
}
