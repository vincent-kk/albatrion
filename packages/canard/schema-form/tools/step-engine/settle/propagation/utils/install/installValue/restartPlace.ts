import type { Form } from '../../../types/form';
import { createItem } from '../../instances/createItem';
import { retireItem } from '../../instances/retireItem';
import { relive } from '../../presence/relive';

/**
 * Restarts a prefix place that a whole write vacates, a member the write truncates (MODEL 86, 397): its item retires and a
 * fresh item without original takes the place, which keeps its position's original until the operation ends
 * (`dropVacatedOriginals`).
 * @param form - The mounted form; retires and creates items and appends to `vacated`.
 * @param array - The array occurrence id.
 * @param list - The array's item list; its entry at `i` is replaced.
 * @param i - The vacated place, at or beyond the member count and below the prefix length.
 */
export function restartPlace(
  form: Form,
  array: number,
  list: number[],
  i: number,
) {
  const original = form.original[list[i]];
  retireItem(form, list[i]);
  list[i] = createItem(form, array, undefined, undefined, i);
  form.original[list[i]] = original;
  form.vacated.push(list[i]);
  form.pos[list[i]] = i;
  relive(form, list[i]);
}
