import type { Form } from '../../../../structures/state/types/form';
import { BudgetError } from '../../utils/errors/BudgetError';

/**
 * Runs a Solve after the first, inside the reactions (MODEL 345).
 * @param form - The mounted form; `error` is read after the Solve.
 * @param propagate - The Solve step.
 * @throws BudgetError when the Solve exhausted a loop, which fails the settlement.
 */
export function solveAgain(form: Form, propagate: (form: Form) => void) {
  propagate(form);
  if (form.error !== null) throw new BudgetError();
}
