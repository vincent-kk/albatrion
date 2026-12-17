import { LEAF } from '../../../../../../structures/graph/constants/occurrenceKinds';
import { markChanged } from '../../../../utils/cells/markChanged';
import { setLeaf } from '../../../../utils/cells/setLeaf';
import { enqueue } from '../../../../utils/queue/enqueue';
import { markRuleTouched } from '../../../../utils/queue/markRuleTouched';
import { hasActiveFormula } from '../../../../../../structures/state/utils/selections/hasActiveFormula';
import type { Form } from '../../../../../../structures/state/types/form';

/**
 * Record reset appearances and protect accepted derived initial sources before the first Solve.
 * @param form - The installed form in load mode.
 * @param scope - The reset fields and their installed positions, in traversal order.
 */
export function primeResetScope(form: Form, scope: readonly number[]): void {
  const op = form.operation;
  for (const occurrence of scope) {
    const innerOccurrence = form.template[occurrence];
    const localIndex = form.local[occurrence];
    // MODEL 391: the load filter protects a supplied initial value at every derived field of the scope, also one that
    // becomes live only during the load.
    if (form.kind[occurrence] === LEAF && innerOccurrence.formula[localIndex])
      form.initialHeld[occurrence] =
        form.readAccepted[occurrence](form, occurrence, form.stored[form.slot[occurrence]]) !== undefined;
    if (!form.live[occurrence]) continue;
    // A recreated item already appeared in reliveItems.
    if (form.appearedAt[occurrence] !== op) {
      form.appearedAt[occurrence] = op;
      if (innerOccurrence.defaultFields?.has(localIndex)) form.appeared.push(occurrence);
    }
    if (innerOccurrence.injectionRules?.has(localIndex)) {
      if (form.injections) form.injections.loadScope.add(occurrence);
      else form.seenLive[occurrence] = false;
      markRuleTouched(form, occurrence);
    }
    if (form.kind[occurrence] !== LEAF) {
      markChanged(form, occurrence);
      continue;
    }
    if (innerOccurrence.formula[localIndex] && (!innerOccurrence.selections?.has(localIndex) || hasActiveFormula(form, occurrence))) {
      form.forcedAt[occurrence] = form.revision;
      enqueue(form, occurrence);
    } else setLeaf(form, occurrence, form.readAccepted[occurrence](form, occurrence, form.stored[form.slot[occurrence]]));
  }
}
