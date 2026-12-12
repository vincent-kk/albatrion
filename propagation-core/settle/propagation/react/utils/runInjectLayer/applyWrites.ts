import { LEAF } from '../../../constants/occurrenceKinds';
import type { Form } from '../../../types/form';
import { installAt } from '../../../utils/install/installAt';
import { isMisfit } from '../../../utils/readings/isMisfit';
import { isDeepSame } from '../../../utils/values/isDeepSame';
import { readWorkingValue } from '../readWorkingValue';

/**
 * Applies the writes of one injectTo layer as one step (MODEL lines 266-283): a write equal to the working value
 * overlaid with the step's earlier writes is dropped unless its target misfits; during a load an injection fills only
 * unprotected places (MODEL line 393).
 * @param form - The mounted form; installs the effective writes.
 * @param targets - The target occurrence of each write, in merge order.
 * @param values - The value of each write, by index of `targets`.
 * @returns Whether a write was effective.
 */
export function applyWrites(
  form: Form,
  targets: number[],
  values: unknown[],
): boolean {
  const written = new Map<number, unknown>();
  let effective = false;
  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    const value = values[i];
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
  return effective;
}
