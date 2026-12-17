import {
  OPERATION_REPORT_BUDGET,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import { markReportSource } from '../../utils/reports/markReportSource';
import { selectCheckpoint } from '../../commit';
import { react } from '../../react';
import { appearAgainstBaseline, propagate } from '../../solve';
import type { Form } from '../../../../structures/state/types/form';
import { BudgetError } from '../../utils/errors/BudgetError';
import { dropVacatedOriginals } from '../../utils/instances/dropVacatedOriginals';
import { enqueuePending } from './settle/enqueuePending';
import { restoreInjectionObservations } from './settle/restoreInjectionObservations';

/**
 * Settle an installed input: Solve, then the defaults reaction (one appeared, live, empty field with a default per
 * step, in declaration order, each step installed as a write and solved before the next is chosen; MODEL Defaults,
 * one at a time). A budget error in either part selects the checkpoint.
 * @param form - The mounted form with the operation's input installed. Sets `form.error` on a budget error,
 * resets `form.diagnostic`, empties `form.appeared`, and extends the journal with the reactions' changes.
 * Rethrows any error that is not a `BudgetError`.
 * @param loadScope - Occurrences initialized against an empty baseline, when resetting a gated subtree.
 */
export function settle(form: Form, loadScope?: readonly number[]) {
  form.diagnostic = false;
  if (form.flipped.length) appearAgainstBaseline(form);
  if (form.pending.length) enqueuePending(form);
  const callerLength = form.stored.length;
  const callerFlips = form.flipped.length;
  propagate(form);
  const firstFailed = form.error !== null;
  if (firstFailed && form.injections && (form.injections.arrays.size || form.injections.regions?.size)) {
    form.firstSolveCheckpoint = {
      mark: form.installMark, length: callerLength, flips: callerFlips,
      arrays: [...new Set([...form.injections.arrays, ...form.injections.regions ?? []])],
    };
  }
  const firstMark = form.journalKind.length;
  const firstLength = form.stored.length;
  const observations = form.injections && form.ruleTouched.slice();
  // MODEL 224: `Solve` evaluates no default and no handler; reactions follow only a successful first Solve (MODEL 345).
  if (!firstFailed && !form.recursiveInputRefusal) {
    if (loadScope)
      for (const id of loadScope)
        if (form.live[id]) form.inLAt[id] = form.operation;
    try {
      react(form, propagate);
    } catch (error) {
      if (!(error instanceof BudgetError)) throw error;
    }
  }
  if (form.error !== null) {
    markReportSource(form, OPERATION_REPORT_BUDGET);
    selectCheckpoint(form, firstFailed, firstMark, firstLength);
    restoreInjectionObservations(form, firstFailed ? undefined : observations);
  }
  form.appeared.length = 0;
  dropVacatedOriginals(form);
}
