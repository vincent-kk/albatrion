import type { Form } from '../../../../../structures/state/types/form';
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
 * @param index - The vacated place, at or beyond the member count and below the prefix length.
 */
export function restartPlace(
  form: Form,
  array: number,
  list: number[],
  index: number,
) {
  const original = form.original[list[index]];
  retireItem(form, list[index]);
  list[index] = createItem(form, array, undefined, undefined, index);
  form.original[list[index]] = original;
  form.vacated.push(list[index]);
  form.pos[list[index]] = index;
  relive(form, list[index]);
}
