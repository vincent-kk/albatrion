import type { Form } from '../../types/form';
import { formatReactionPath } from '../../utils/address/formatReactionPath';
import { readTypedPath } from '../../utils/address/readTypedPath';
import { assembleBudgetParticipants } from '../../utils/budget/assembleBudgetParticipants';
import { BudgetError } from '../../utils/errors/BudgetError';
import { applyWrites } from './runInjectLayer/applyWrites';
import { invokeHandlers } from './runInjectLayer/invokeHandlers';
import { selectFiring } from './runInjectLayer/selectFiring';

/**
 * Runs one injectTo layer (MODEL lines 266-283). A rule on a live field fires when it was not attached in x_seen or
 * its reading differs; all handlers read the same x. Their returns resolve against the firing field and apply in
 * merge order (declaration order, then position in the return) as one step whose equal writes are dropped against
 * the working value overlaid with the step's earlier writes.
 * Journals the new injection baseline (`seenLive`, `seenValue`) and the firing counts, clears `ruleTouched`,
 * advances `layer`, installs the effective writes and, when any was effective, solves again.
 * @param form - The mounted form; its rule-touched fields and injection handlers are read.
 * @param propagate - The Solve step run after effective writes.
 * @returns Whether a write was effective.
 * @throws BudgetError naming the paths of rules whose next firing would exceed 64 in one operation; "unsupported:
 * ..." via refuseUnsupported when a returned address is missing. A handler that throws is skipped.
 */
export function runInjectLayer(
  form: Form,
  propagate: (form: Form) => void,
): boolean {
  if (form.ruleTouched.length === 0) return false;
  const firing = selectFiring(form);
  form.layer++;
  if (firing.length === 0 || form.manual) return false;
  // Refused before any invocation, so a refused layer calls no handler.
  const over = firing.filter(
    (id) =>
      (form.firedOp[id] === form.operation ? form.firedCount[id] : 0) + 1 > 64,
  );
  if (over.length) {
    form.error = assembleBudgetParticipants(over.map((id) => [
      formatReactionPath(readTypedPath(form, id)), form.tmpl[id].inject[form.local[id]]!.declaration,
    ]));
    throw new BudgetError();
  }
  const targets: number[] = [];
  const values: unknown[] = [];
  invokeHandlers(form, firing, targets, values);
  form.revision++;
  if (!applyWrites(form, targets, values)) return false;
  propagate(form);
  return true;
}
