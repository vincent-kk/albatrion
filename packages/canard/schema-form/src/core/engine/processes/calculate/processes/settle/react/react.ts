import type { State } from '../../../structures/state/types/state';
import { fillWaitingDefaults } from './utils/fillWaitingDefaults/fillWaitingDefaults';
import { runFixedInjectLayer } from './utils/runFixedInjectLayer';
import { startInsertedItem } from './utils/startInsertedItem';

/**
 * Settles a form after its first Solve: fills defaults one at a time, starts an item inserted without a value as its
 * empty container, then runs one injection layer, and repeats while a layer writes. Each step solves again, so the form is propagated to a fixed point.
 * @param state - The mounted state; its appeared fields, rule-touched fields, journal and solved state are changed.
 * @param propagate - The Solve step, passed in because react and solve may not import each other.
 * @param insertedItem - The item the operation inserted without a value, if any.
 * @throws BudgetError when a later Solve exhausts a loop or an injection chain exceeds its budget; "unsupported: ..."
 * via refuseUnsupported for an unready default or a missing injection target.
 */
export function react(state: State, propagate: (state: State) => void, insertedItem?: number) {
  const op = state.operation;
  // The settlement ends when no layer writes.
  for (;;) {
    fillWaitingDefaults(state, op, propagate);
    if (state.recursiveInputRefusal) break;
    if (insertedItem !== undefined) startInsertedItem(state, insertedItem, propagate);
    const masked = state.graph.hasMaskedInjections && state.injections?.dirty.size;
    if (!state.injections || (!state.ruleTouched.length && !masked) || !runFixedInjectLayer(state, propagate))
      break;
  }
}
