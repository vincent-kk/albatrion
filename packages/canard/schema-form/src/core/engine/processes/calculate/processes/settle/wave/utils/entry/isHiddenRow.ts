import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../structures/state/types/formReading';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';

/**
 * Tell whether an object is, or lies in, a row of a list that a form hides although a declaration in effect there offers
 * it. A list no declaration offers yet is a key of its object until it appears.
 * @param form - The form.
 * @param id - The object.
 * @returns Whether a hidden list lies between the object and the nearest field the form shows, all of them offered.
 */
export function isHiddenRow(form: FormReading, id: number): boolean {
  let isInList = false;
  for (
    let up = form.parent[id];
    up >= 0 && !form.live[up];
    up = form.parent[up]
  ) {
    if (readSelection(form, up)?.selections.length === 0) return false;
    isInList ||= form.kind[up] === ARRAY;
  }
  return isInList;
}
