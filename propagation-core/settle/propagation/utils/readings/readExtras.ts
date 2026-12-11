import type { Form } from '../../types/form';
import { copyValue } from '../values/copyValue';
import { isRecord } from '../values/isRecord';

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
  form.extrasSrc[at] = src;
  let list: [string, unknown][] | null = null;
  if (isRecord(src)) {
    const declared = form.tmpl[id].childByKey[form.local[id]]!;
    for (const k of Object.keys(src))
      if (!declared.has(k) && src[k] !== undefined)
        (list ??= []).push([k, copyValue(src[k])]);
  }
  form.extrasList[at] = list;
  if (form.instrument && list !== null) form.instrument.extrasSeen++;
}
