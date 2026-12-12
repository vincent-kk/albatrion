import type { Form } from '../../types/form';

/**
 * Count the positions of an array: its member count (`Form.members`; vacated prefix places are not positions of its
 * value), or for a bare array (no item template) its source's length.
 * @param form - The form; reads `members` or the stored source.
 * @param array - An array occurrence id.
 */
export function readExtent(form: Form, array: number): number {
  if (form.tmpl[array].template[form.local[array]] !== null)
    return form.members[array];
  const v = form.stored[form.slot[array]];
  return Array.isArray(v) ? v.length : 0;
}
