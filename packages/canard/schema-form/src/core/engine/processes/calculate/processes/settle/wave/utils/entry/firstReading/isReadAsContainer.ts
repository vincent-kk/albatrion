import type { FormReading } from '../../../../../../structures/state/types/formReading';
import { excludesContainer } from '../../../../../../structures/state/utils/readings/excludesContainer';
import { findLiveTwin } from '../../../../../../structures/state/utils/selections/findLiveTwin';

/**
 * Tell whether a form reads what stands at the address of an object or a list as that kind. The nearest field that shows
 * at the address or above it decides: it has to be the one the address belongs to, with types that leave it its kind.
 * Below a number, or below declarations in conflict, nothing is read. An address no field shows is read as it was
 * written.
 * @param form - The form before the layout follows the input.
 * @param id - An object or a list, live or not.
 * @returns Whether what lies below the address can be read.
 */
export function isReadAsContainer(form: FormReading, id: number): boolean {
  let at = id;
  let live = findLiveTwin(form, at);
  while (live < 0 && form.parent[at] >= 0) {
    at = form.parent[at];
    live = findLiveTwin(form, at);
  }
  return (
    live < 0 ||
    (form.kind[live] === form.kind[at] && !excludesContainer(form, live))
  );
}
