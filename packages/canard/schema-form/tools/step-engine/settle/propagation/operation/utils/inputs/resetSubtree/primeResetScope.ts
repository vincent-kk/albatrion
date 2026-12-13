import { LEAF } from '../../../../constants/occurrenceKinds';
import { markChanged } from '../../../../utils/cells/markChanged';
import { setLeaf } from '../../../../utils/cells/setLeaf';
import { enqueue } from '../../../../utils/queue/enqueue';
import { markRuleTouched } from '../../../../utils/queue/markRuleTouched';
import { hasActiveFormula } from '../../../../utils/selections/hasActiveFormula';
import type { Form } from '../../../../types/form';

/**
 * Record reset appearances and protect accepted derived initial sources before the first Solve.
 * @param form - The installed form in load mode.
 * @param scope - The reset fields and their installed positions, in traversal order.
 */
export function primeResetScope(form: Form, scope: readonly number[]): void {
  const op = form.operation;
  for (const x of scope) {
    const T = form.tmpl[x];
    const l = form.local[x];
    // MODEL 391: the load filter protects a supplied initial value at every derived field of the scope, also one that
    // becomes live only during the load.
    if (form.kind[x] === LEAF && T.formula[l])
      form.initialHeld[x] =
        form.readAccepted[x](form, x, form.stored[form.slot[x]]) !== undefined;
    if (!form.live[x]) continue;
    // A recreated item already appeared in reliveItems.
    if (form.appearedAt[x] !== op) {
      form.appearedAt[x] = op;
      if (T.defaultFields?.has(l)) form.appeared.push(x);
    }
    if (T.inject[l] !== null || T.injectionRules?.has(l)) {
      if (form.injections) form.injections.loadScope.add(x);
      else form.seenLive[x] = false;
      markRuleTouched(form, x);
    }
    if (form.kind[x] !== LEAF) {
      markChanged(form, x);
      continue;
    }
    if (T.formula[l] && (!T.selections?.has(l) || hasActiveFormula(form, x))) {
      form.forcedAt[x] = form.revision;
      enqueue(form, x);
    } else setLeaf(form, x, form.readAccepted[x](form, x, form.stored[form.slot[x]]));
  }
}
