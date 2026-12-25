import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../structures/state/types/formReading';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { isReadAsContainer } from './firstReading/isReadAsContainer';

/**
 * Tell whether a value lies in a list whose rows no condition has read: the form shows another type there, or it hides
 * the list although a declaration in effect offers the outermost hidden address around it. The rows are kept as they
 * were given. What no declaration offers yet is a key of the object above it.
 * @param form - The form, before its layout follows the conditions.
 * @param id - The object or the list.
 * @returns Whether the value lies in such a list.
 */
export function isKeptByField(form: FormReading, id: number): boolean {
  let list = form.parent[id];
  while (list >= 0 && form.kind[list] !== ARRAY) list = form.parent[list];
  if (list < 0) return false;
  if (!isReadAsContainer(form, list)) return true;
  let outermost = -1;
  for (
    let up = list;
    up >= 0 && findLiveTwin(form, up) < 0;
    up = form.parent[up]
  )
    outermost = up;
  return (
    outermost >= 0 && readSelection(form, outermost)?.selections.length !== 0
  );
}
