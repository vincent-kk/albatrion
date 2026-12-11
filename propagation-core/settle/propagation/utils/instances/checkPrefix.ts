import type { Form } from '../../types/form';
import { readPath } from '../address/readPath';
import { refuseUnsupported } from '../errors/refuseUnsupported';

/**
 * Refuse an array extent that would vacate places of a tuple's prefix.
 *
 * @param form - the mounted form; read only.
 * @param array - a live array occurrence id.
 * @param length - the item count the array is about to take.
 * @throws "unsupported: ..." via refuseUnsupported when the array has a prefix and `length` is below its length.
 */
export function checkPrefix(form: Form, array: number, length: number) {
  const pre = form.tmpl[array].prefix[form.local[array]];
  if (pre !== null && length < pre.length)
    refuseUnsupported(
      `a vacated prefix place at ${readPath(form, array)} (Q6)`,
    );
}
