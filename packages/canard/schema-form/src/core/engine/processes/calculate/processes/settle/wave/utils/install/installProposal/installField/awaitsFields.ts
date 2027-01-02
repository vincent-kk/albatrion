import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import {
  ARRAY,
  OBJECT,
} from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../../../structures/state/utils/address/findLiveChild';
import { resolveLiveItem } from '../../../../../../../structures/state/utils/selections/resolveLiveItem';
import { wasFieldKey } from '../../../../../utils/install/wasFieldKey';
import { wasFieldName } from '../../../../../utils/install/wasFieldName';
import { findWaitingList } from '../../../structure/findWaitingList';

/**
 * Tell whether a value has a part for a name or a row whose field has yet to appear, while the object or the list shows a value there itself.
 * The field starts with what the rule gives it, so an equal value changes the form all the same.
 * @param state - The state before the write; read only.
 * @param id - A live field.
 * @param value - What a rule gives it.
 */
export function awaitsFields(
  state: State,
  id: number,
  value: unknown,
): boolean {
  if (isArray(value)) {
    const list = state.kind[id] === ARRAY ? id : findWaitingList(state, id);
    if (list < 0) return false;
    return state.items[list]!.some((item, index) => {
      if (value[index] === undefined) return false;
      const row = resolveLiveItem(state, item);
      return state.live[row]
        ? awaitsFields(state, row, value[index])
        : state.ownRows[state.slot[row]] !== undefined &&
            wasFieldName(state, row);
    });
  }
  if (state.kind[id] !== OBJECT || !isPlainObject(value)) return false;
  const record = state.stored[state.slot[id]];
  return Object.keys(value).some((name) => {
    const child = findLiveChild(state, id, name);
    if (child >= 0) return awaitsFields(state, child, value[name]);
    return (
      isPlainObject(record) &&
      getOwnProperty(record, name) !== undefined &&
      wasFieldKey(state, id, name)
    );
  });
}
