import type { State } from '../../../../structures/state/types/state';
import { react } from '../../react';
import { appearAgainstBaseline, propagate } from '../../solve';
import { BudgetError } from '../../utils/errors/BudgetError';
import { dropVacatedOriginals } from '../../utils/instances/dropVacatedOriginals';
import { enqueuePending } from './settle/enqueuePending';

/**
 * Settle an installed input: Solve, then the defaults reaction (one appeared, live, empty field with a default per
 * step, in declaration order, each step installed as a write and solved before the next is chosen) and the inject
 * layers.
 * @param state - The mounted state with the operation's input installed. Empties `state.appeared` and extends the
 * journal with the reactions' changes.
 * @param loadScope - Occurrences initialized against an empty baseline, when resetting a gated subtree.
 * @param insertedItem - The item an array verb inserted without a value, which may start as an empty container.
 * @throws BudgetError when a budget ends the settlement: `operate` then discards the whole input, so nothing after
 * this call may run on the unsettled state.
 */
export function settle(state: State, loadScope?: readonly number[], insertedItem?: number) {
  if (state.flipped.length) appearAgainstBaseline(state);
  if (state.pending.length) enqueuePending(state);
  propagate(state);
  if (state.error !== null) throw new BudgetError();
  // `Solve` evaluates no default and no handler; reactions follow it.
  if (!state.recursiveInputRefusal) {
    if (loadScope)
      for (const id of loadScope)
        if (state.live[id]) state.inLAt[id] = state.operation;
    react(state, propagate, insertedItem);
  }
  state.appeared.length = 0;
  dropVacatedOriginals(state);
}
