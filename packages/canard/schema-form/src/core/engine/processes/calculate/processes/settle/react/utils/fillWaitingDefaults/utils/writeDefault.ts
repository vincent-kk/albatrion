import type { Form } from '../../../../../../structures/state/types/form';
import { recordLoadInitial } from '../../../../utils/selections/recordLoadInitial';
import { installAt } from '../../../../utils/install/installAt';
import { readDefault } from '../../readDefault';
import { solveAgain } from '../../solveAgain';
import { installChargedDefault } from './installChargedDefault';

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
    form.template[id].groupDefault[form.local[id]] !== null &&
    readDefault(form, id) !== form.template[id].defaults[form.local[id]]
  )
    form.instrument.groupDefaults++;
  const value = readDefault(form, id);
  const declaration = form.template[id].defaultDeclarations?.get(form.local[id]);
  if (declaration && form.injections) installChargedDefault(form, id, value, declaration);
  else installAt(form, id, value, false);
  if (form.loadInitial) recordLoadInitial(form, form.slot[id], value);
  if (
    form.loading &&
    form.readAccepted[id](form, id, form.stored[form.slot[id]]) !== undefined
  )
    form.protectedSlots.add(form.slot[id]);
  solveAgain(form, propagate);
  if (form.injections) form.injections.solveAncestry = undefined;
}
