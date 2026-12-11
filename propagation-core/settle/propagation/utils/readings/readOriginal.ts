import { ARRAY } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { isRecord } from '../values/isRecord';

/**
 * Read the original portion of an occurrence's slot (MODEL line 411): the value found by its keys below the
 * nearest item root's original, or below the load data when no item root lies above.
 * @param form - The form; reads `original` and `loadData`.
 * @param id - An occurrence id.
 * @returns The original value, or undefined when none exists there.
 */
export function readOriginal(form: Form, id: number): unknown {
  const keys: string[] = [];
  let at = id;
  while (form.parent[at] >= 0 && form.kind[form.parent[at]] !== ARRAY) {
    keys.push(form.tmpl[at].key[form.local[at]]);
    at = form.parent[at];
  }
  let base = form.parent[at] < 0 ? form.loadData : form.original[at];
  for (let k = keys.length - 1; k >= 0; k--)
    base = isRecord(base) ? base[keys[k]] : undefined;
  return base;
}
