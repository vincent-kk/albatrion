import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../structures/state/types/formReading';

/**
 * Tell whether an object is, or lies in, a row of a list that a form does not show.
 * @param form - The form.
 * @param id - The object.
 * @returns Whether a hidden list lies between the object and the nearest field the form shows.
 */
export function isHiddenRow(form: FormReading, id: number): boolean {
  for (
    let up = form.parent[id];
    up >= 0 && !form.live[up];
    up = form.parent[up]
  )
    if (form.kind[up] === ARRAY) return true;
  return false;
}
