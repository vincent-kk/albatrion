import { isPlainObject } from '@winglet/common-utils/filter';
import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../constants/copyRemoveUndefinedOptions';
import type { Form } from '../../types/form';
import { isExtraKey } from './isExtraKey';

/**
 * Read the undeclared keys of the object stored at a slot and cache them by the stored object's identity.
 * @param form - The form; writes `extrasSrc` and `extrasList` at the slot, and counts a sighting when instrumented.
 * @param id - The object occurrence id that owns the slot; its declared child names are excluded.
 * @param at - The occurrence's address slot.
 *
 * `extrasList` becomes copies of the `[key, value]` pairs in stored order, or null when there are none.
 */
export function readExtras(form: Form, id: number, at: number) {
  const src = form.stored[at];
  const declared = form.template[id].childByKey[form.local[id]]!;
  form.extrasSrc[at] = [src, declared];
  let list: [string, unknown][] | null = null;
  if (isPlainObject(src)) {
    for (const key of Object.keys(src))
      if (isExtraKey(declared, src, key))
        (list ??= []).push([key, removeUndefined(src[key], COPY_REMOVE_UNDEFINED_OPTIONS)]);
  }
  form.extrasList[at] = list;
  if (form.instrument && list !== null) form.instrument.extrasSeen++;
}
