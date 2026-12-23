import {
  OPERATION_REPORT_BUDGET,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import { markReportSource } from '../../utils/reports/markReportSource';
import { selectCheckpoint } from '../../commit';
import { react } from '../../react';
import { appearAgainstBaseline, propagate } from '../../solve';
import type { State } from '../../../../structures/state/types/state';
import { BudgetError } from '../../utils/errors/BudgetError';
import { dropVacatedOriginals } from '../../utils/instances/dropVacatedOriginals';
import { enqueuePending } from './settle/enqueuePending';
import { restoreInjectionObservations } from './settle/restoreInjectionObservations';

/**
 * Settle an installed input: Solve, then the defaults reaction (one appeared, live, empty field with a default per
 * step, in declaration order, each step installed as a write and solved before the next is chosen). A budget error in either part selects the checkpoint.
 * @param state - The mounted state with the operation's input installed. Sets `state.error` on a budget error,
 * resets `state.diagnostic`, empties `state.appeared`, and extends the journal with the reactions' changes.
 * Rethrows any error that is not a `BudgetError`.
 * @param loadScope - Occurrences initialized against an empty baseline, when resetting a gated subtree.
 * @param insertedItem - The item an array verb inserted without a value, which may start as an empty container.
 */
export function settle(state: State, loadScope?: readonly number[], insertedItem?: number) {
  state.diagnostic = false;
  if (state.flipped.length) appearAgainstBaseline(state);
  if (state.pending.length) enqueuePending(state);
  const callerLength = state.stored.length;
  const callerFlips = state.flipped.length;
  propagate(state);
  const firstFailed = state.error !== null;
  if (firstFailed && state.injections && (state.injections.arrays.size || state.injections.regions?.size)) {
    state.firstSolveCheckpoint = {
      mark: state.installMark, length: callerLength, flips: callerFlips,
      arrays: [...new Set([...state.injections.arrays, ...state.injections.regions ?? []])],
    };
  }
  const firstMark = state.journalKind.length;
  const firstLength = state.stored.length;
  const observations = state.injections && state.ruleTouched.slice();
  // `Solve` evaluates no default and no handler; reactions follow only a successful first Solve.
  if (!firstFailed && !state.recursiveInputRefusal) {
    if (loadScope)
      for (const id of loadScope)
        if (state.live[id]) state.inLAt[id] = state.operation;
    try {
      react(state, propagate, insertedItem);
    } catch (error) {
      if (!(error instanceof BudgetError)) throw error;
    }
  }
  if (state.error !== null) {
    markReportSource(state, OPERATION_REPORT_BUDGET);
    selectCheckpoint(state, firstFailed, firstMark, firstLength);
    restoreInjectionObservations(state, firstFailed ? undefined : observations);
  }
  state.appeared.length = 0;
  dropVacatedOriginals(state);
}
