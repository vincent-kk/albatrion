import { THREW } from '../../../constants/threw';
import type { Form } from '../../../../../structures/state/types/form';
import type { BoundControl } from '../../../../../structures/graph/types/selection';
import { setSelectedFailure } from './setSelectedFailure';

/**
 * Evaluate the selected derived declaration and protect the source installed by a load.
 * @param form - The form currently solving.
 * @param id - The owning field.
 * @param rule - Its selected derived rule.
 * @param consumed - Rule identity followed by its consumed facts.
 * @returns The resulting source or the thrown marker.
 */
export function evaluateSelectedDerived(form: Form, id: number, rule: BoundControl, consumed: readonly unknown[]): unknown {
  const held = form.stored[form.slot[id]];
  try {
    const value = rule.expression.evaluate(consumed.slice(1));
    setSelectedFailure(form, id, rule.expression);
    return value === undefined || form.loading && form.initialHeld[id] ? held : value;
  } catch (cause) {
    setSelectedFailure(form, id, rule.expression, { cause });
    if (form.instrument) form.instrument.throws++;
    return THREW;
  }
}
