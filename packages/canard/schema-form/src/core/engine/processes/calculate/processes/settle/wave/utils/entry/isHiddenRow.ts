import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../structures/state/types/formReading';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';

/**
 * Tell whether an object is, or lies in, a row of a list that a form hides although a declaration in effect offers the
 * outermost hidden address. What no declaration offers yet is a key of its object until it appears.
 * @param form - The form.
 * @param id - The object.
 * @returns Whether a hidden list lies between the object and the nearest field the form shows.
 */
export function isHiddenRow(form: FormReading, id: number): boolean {
  let isInList = false;
  let outermost = -1;
  for (
    let up = form.parent[id];
    up >= 0 && !form.live[up];
    up = form.parent[up]
  ) {
    outermost = up;
    isInList ||= form.kind[up] === ARRAY;
  }
  return isInList && readSelection(form, outermost)?.selections.length !== 0;
}
