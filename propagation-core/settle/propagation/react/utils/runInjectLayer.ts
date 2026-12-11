import { LEAF } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { readPath } from '../../utils/address/readPath';
import { BudgetError } from '../../utils/errors/BudgetError';
import { refuseUnsupported } from '../../utils/errors/refuseUnsupported';
import { installAt } from '../../utils/install/installAt';
import { isMisfit } from '../../utils/readings/isMisfit';
import { readOutput } from '../../utils/readings/readOutput';
import { isDeepSame } from '../../utils/values/isDeepSame';
import { isSame } from '../../utils/values/isSame';
import { compareMergeOrder } from './compareMergeOrder';
import { readWorkingValue } from './readWorkingValue';
import { resolveTarget } from './resolveTarget';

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
  const touched = form.ruleTouched;
  if (touched.length === 0) return false;
  touched.sort((a, b) => compareMergeOrder(form, a, b));
  const firing: number[] = [];
  for (const id of touched) {
    if (
      form.live[id] &&
      (!form.seenLive[id] || !isSame(form.seenValue[id], readOutput(form, id)))
    )
      firing.push(id);
    form.journal.push(
      form.seenLive,
      id,
      form.seenLive[id],
      form.seenValue,
      id,
      form.seenValue[id],
    );
    form.seenLive[id] = form.live[id];
    form.seenValue[id] = readOutput(form, id);
  }
  touched.length = 0;
  form.layer++;
  if (firing.length === 0 || form.manual) return false;
  // Refused before any invocation, so a refused layer calls no handler.
  const over = firing.filter(
    (id) =>
      (form.firedOp[id] === form.operation ? form.firedCount[id] : 0) + 1 > 64,
  );
  if (over.length) throw new BudgetError(over.map((id) => readPath(form, id)));
  const writes: unknown[] = [];
  for (const id of firing) {
    if (form.firedOp[id] !== form.operation) {
      form.journal.push(form.firedOp, id, form.firedOp[id]);
      form.firedOp[id] = form.operation;
      form.firedCount[id] = 0;
    }
    form.journal.push(form.firedCount, id, form.firedCount[id]);
    ++form.firedCount[id];
    let out: unknown;
    try {
      out = form.tmpl[id].inject[form.local[id]]!(readOutput(form, id), {
        dataPath: readPath(form, id),
      });
    } catch {
      if (form.instrument) form.instrument.throws++;
      continue;
    }
    if (out === null || out === undefined) continue;
    const entries: unknown[] = [];
    let refused = false;
    for (const [address, value] of Object.entries(
      out as Record<string, unknown>,
    )) {
      if (value === undefined) continue;
      const target = resolveTarget(form, id, address);
      if (target < 0) {
        refused = true;
        break;
      }
      entries.push(target, value);
    }
    if (refused)
      refuseUnsupported(`injectTo target missing from ${readPath(form, id)}`);
    for (const e of entries) writes.push(e);
  }
  form.revision++;
  const written = new Map<number, unknown>();
  let effective = false;
  for (let i = 0; i < writes.length; i += 2) {
    const target = writes[i] as number;
    const value = writes[i + 1];
    // During a load an injection fills only unprotected places (MODEL line 393).
    if (form.loading && form.protectedSlots.has(form.slot[target])) continue;
    const working = written.has(target)
      ? written.get(target)
      : readWorkingValue(form, target);
    if (isDeepSame(value, working) && !isMisfit(form, target)) continue;
    written.set(target, value);
    installAt(form, target, value, form.kind[target] !== LEAF);
    if (form.instrument) form.instrument.injected++;
    effective = true;
  }
  if (!effective) return false;
  propagate(form);
  return true;
}
