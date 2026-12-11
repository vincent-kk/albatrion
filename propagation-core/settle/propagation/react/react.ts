import type { Form } from '../types/form';
import { fillWaitingDefaults } from './utils/fillWaitingDefaults/fillWaitingDefaults';
import { runInjectLayer } from './utils/runInjectLayer';

/**
 * Settles a form after its first Solve (MODEL Settlement): fills defaults one at a time, then runs one injection
 * layer, and repeats while a layer writes. Each step solves again, so the form is propagated to a fixed point.
 * @param form - The mounted form; its appeared fields, rule-touched fields, journal and solved state are changed.
 * @param propagate - The Solve step, passed in because react and solve may not import each other.
 * @throws BudgetError when a later Solve exhausts a loop or an injection chain exceeds its budget; "unsupported: ..."
 * via refuseUnsupported for an unready default or a missing injection target.
 */
export function react(form: Form, propagate: (form: Form) => void) {
  const op = form.operation;
  // MODEL line 321: the settlement ends when no layer writes.
  for (;;) {
    fillWaitingDefaults(form, op, propagate);
    if (form.ruleTouched.length === 0 || !runInjectLayer(form, propagate))
      break;
  }
}
