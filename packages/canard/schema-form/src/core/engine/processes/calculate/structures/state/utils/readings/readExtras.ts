import { isPlainObject } from '@winglet/common-utils/filter';
import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../constants/copyRemoveUndefinedOptions';
import type { State } from '../../types/state';
import { isExtraKey } from './isExtraKey';

/**
 * Read the undeclared keys of the object stored at a slot and cache them by the stored object's identity.
 * @param state - The state; writes `extrasSrc` and `extrasList` at the slot, and counts a sighting when instrumented.
 * @param id - The object occurrence id that owns the slot; its declared child names are excluded.
 * @param at - The occurrence's address slot.
 *
 * `extrasList` becomes copies of the `[key, value]` pairs in stored order, or null when there are none.
 */
export function readExtras(state: State, id: number, at: number) {
  const src = state.stored[at];
  const declared = state.template[id].childByKey[state.local[id]]!;
  state.extrasSrc[at] = [src, declared];
  let list: [string, unknown][] | null = null;
  if (isPlainObject(src)) {
    for (const key of Object.keys(src))
      if (isExtraKey(declared, src, key))
        (list ??= []).push([key, removeUndefined(src[key], COPY_REMOVE_UNDEFINED_OPTIONS)]);
  }
  state.extrasList[at] = list;
  if (state.instrument && list !== null) state.instrument.extrasSeen++;
}
