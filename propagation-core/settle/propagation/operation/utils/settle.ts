import { selectCheckpoint } from '../../commit';
import { react } from '../../react';
import { appearAgainstBaseline } from '../../solve';
import { propagate } from '../../solve';
import type { Form } from '../../types/form';
import { BudgetError } from '../../utils/errors/BudgetError';
import { dropVacatedOriginals } from '../../utils/instances/dropVacatedOriginals';
import { enqueuePending } from '../../utils/queue/enqueuePending';

/**
 * Settle an installed input: Solve, then the defaults reaction (one appeared, live, empty field with a default per
 * step, in declaration order, each step installed as a write and solved before the next is chosen; MODEL Defaults,
 * one at a time). A budget error in either part selects the checkpoint.
 * @param form - The mounted form with the operation's input installed. Sets `form.error` on a budget error,
 * resets `form.diagnostic`, empties `form.appeared`, and extends the journal with the reactions' changes.
 * Rethrows any error that is not a `BudgetError`.
 */
export function settle(form: Form) {
  form.diagnostic = false;
  if (form.flipped.length) appearAgainstBaseline(form);
  if (form.pending.length) enqueuePending(form);
  propagate(form);
  const firstFailed = form.error !== null;
  const firstMark = form.journalKind.length;
  const firstLength = form.stored.length;
  // MODEL 224: `Solve` evaluates no default and no handler; reactions follow only a successful first Solve (MODEL 345).
  if (!firstFailed) {
    try {
      react(form, propagate);
    } catch (error) {
      if (!(error instanceof BudgetError)) throw error;
      form.error = [...(form.error ?? []), ...error.members];
    }
  }
  if (form.error !== null)
    selectCheckpoint(form, firstFailed, firstMark, firstLength);
  form.appeared.length = 0;
  dropVacatedOriginals(form);
}
