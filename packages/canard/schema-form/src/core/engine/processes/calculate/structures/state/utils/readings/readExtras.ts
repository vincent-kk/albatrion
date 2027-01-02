import { isPlainObject } from '@winglet/common-utils/filter';
import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../constants/copyRemoveUndefinedOptions';
import type { FormReading } from '../../types/formReading';
import { isExtraKey } from './isExtraKey';

/**
 * Read the keys an object owns itself in the record stored at its slot and cache them by the stored object's identity.
 * @param state - The state; writes `extrasSrc` and `extrasList` at the slot, and counts a sighting when instrumented.
 * @param id - The object occurrence id that owns the slot.
 * @param at - The occurrence's address slot.
 *
 * `extrasList` becomes copies of the `[key, value]` pairs in stored order, or null when there are none.
 */
export function readExtras(state: FormReading, id: number, at: number) {
  const src = state.stored[at];
  let list: [string, unknown][] | null = null;
  if (isPlainObject(src)) {
    for (const key of Object.keys(src))
      if (isExtraKey(state, id, src, key))
        (list ??= []).push([
          key,
          removeUndefined(src[key], COPY_REMOVE_UNDEFINED_OPTIONS),
        ]);
  }
  state.extrasList[at] = list;
  // Last, so a listing that throws is not taken for a finished one.
  state.extrasSrc[at] = [
    src,
    state.contentTemplate[id].childByKey[state.contentLocal[id]]!,
  ];
  if (state.instrument && list !== null) state.instrument.extrasSeen++;
}
