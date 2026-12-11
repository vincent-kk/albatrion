import type { Form } from '../../types/form';

/**
 * Count the positions of an array: its item instances, or for a bare array (no item template) its source's length.
 * @param form - The form; reads `items` or the stored source.
 * @param array - An array occurrence id.
 */
export function readExtent(form: Form, array: number): number {
  if (form.tmpl[array].template[form.local[array]] !== null)
    return form.items[array]!.length;
  const v = form.stored[form.slot[array]];
  return Array.isArray(v) ? v.length : 0;
}
