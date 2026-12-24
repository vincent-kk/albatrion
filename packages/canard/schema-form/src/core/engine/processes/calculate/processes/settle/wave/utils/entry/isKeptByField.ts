import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../structures/state/types/formReading';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';

/**
 * Tell whether a value lies in a list that a form hides although a declaration in effect offers the outermost hidden
 * address around it. The hidden field keeps such a list as it was given, and its rows have been read by no condition.
 * What no declaration offers yet is a key of the object above it.
 * @param form - The form, before its layout follows the conditions.
 * @param id - The object or the list.
 * @returns Whether a hidden list keeps it.
 */
export function isKeptByField(form: FormReading, id: number): boolean {
  let isInList = false;
  let outermost = -1;
  for (
    let up = form.parent[id];
    up >= 0 && findLiveTwin(form, up) < 0;
    up = form.parent[up]
  ) {
    outermost = up;
    isInList ||= form.kind[up] === ARRAY;
  }
  return isInList && readSelection(form, outermost)?.selections.length !== 0;
}
