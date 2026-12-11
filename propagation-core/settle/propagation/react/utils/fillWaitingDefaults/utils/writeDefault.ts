import type { Form } from '../../../../types/form';
import { installAt } from '../../../../utils/install/installAt';
import { readAccepted } from '../../../../utils/readings/readAccepted';
import { readDefault } from '../../readDefault';
import { solveAgain } from '../../solveAgain';

/**
 * Writes a marked field's selected default and solves again (MODEL 253): installs it in a new revision, protects the
 * filled slot during a load, and counts a group element for the instrument.
 * @param form - The mounted form; the default is installed (journaled) and `protectedSlots` may grow.
 * @param id - The field just marked.
 * @param propagate - The Solve step.
 * @throws BudgetError when the Solve exhausts a loop.
 */
export function writeDefault(
  form: Form,
  id: number,
  propagate: (form: Form) => void,
) {
  form.revision++;
  if (
    form.instrument &&
    form.tmpl[id].groupDefault[form.local[id]] !== null &&
    readDefault(form, id) !== form.tmpl[id].defaults[form.local[id]]
  )
    form.instrument.groupDefaults++;
  installAt(form, id, readDefault(form, id), false);
  if (
    form.loading &&
    readAccepted(form, id, form.stored[form.slot[id]]) !== undefined
  )
    form.protectedSlots.add(form.slot[id]);
  solveAgain(form, propagate);
}
