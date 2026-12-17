import type { State } from '../../../../structures/state/types/state';
import { BudgetError } from '../../utils/errors/BudgetError';

/**
 * Runs a Solve after the first, inside the reactions (MODEL 345).
 * @param state - The mounted state; `error` is read after the Solve.
 * @param propagate - The Solve step.
 * @throws BudgetError when the Solve exhausted a loop, which fails the settlement.
 */
export function solveAgain(state: State, propagate: (state: State) => void) {
  propagate(state);
  if (state.error !== null) throw new BudgetError();
}
