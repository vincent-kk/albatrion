import { ARRAY, LEAF } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { readAccepted } from './readAccepted';
import { readExtent } from './readExtent';

/**
 * Count the positions an array verb sees: an array's own extent, else the length of a terminal field's list
 * reading (an absent or non-list reading counts as empty).
 * @param form - The form; reads kinds, `items` and the stored source.
 * @param id - An occurrence id of an array or a leaf; any other kind counts 0.
 */
export function readVerbExtent(form: Form, id: number): number {
  if (form.kind[id] === ARRAY) return readExtent(form, id);
  if (form.kind[id] !== LEAF) return 0;
  const reading = readAccepted(form, id, form.stored[form.slot[id]]);
  return Array.isArray(reading) ? reading.length : 0;
}
