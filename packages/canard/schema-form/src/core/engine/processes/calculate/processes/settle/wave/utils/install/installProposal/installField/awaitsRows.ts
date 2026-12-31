import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import {
  ARRAY,
  OBJECT,
} from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../../../structures/state/utils/address/findLiveChild';
import { resolveLiveItem } from '../../../../../../../structures/state/utils/selections/resolveLiveItem';
import { wasFieldName } from '../../../../../utils/install/wasFieldName';

/**
 * Tell whether a value has a part for a row whose field has yet to appear, while the list shows a value there itself. The field starts with
 * what the rule gives it, so an equal value changes the form all the same.
 * @param state - The state before the write; read only.
 * @param id - A live field.
 * @param value - What a rule gives it.
 */
export function awaitsRows(state: State, id: number, value: unknown): boolean {
  if (state.kind[id] === ARRAY && isArray(value))
    return state.items[id]!.some((item, index) => {
      if (value[index] === undefined) return false;
      const row = resolveLiveItem(state, item);
      return state.live[row]
        ? awaitsRows(state, row, value[index])
        : state.ownRows[state.slot[row]] !== undefined &&
            wasFieldName(state, row);
    });
  if (state.kind[id] !== OBJECT || !isPlainObject(value)) return false;
  return Object.keys(value).some((name) => {
    const child = findLiveChild(state, id, name);
    return child >= 0 && awaitsRows(state, child, value[name]);
  });
}
