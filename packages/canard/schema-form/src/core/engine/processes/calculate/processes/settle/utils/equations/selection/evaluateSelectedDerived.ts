import type { BoundControl } from '../../../../../structures/graph/types/selection';
import type { State } from '../../../../../structures/state/types/state';
import { THREW } from '../../../constants/threw';
import { setSelectedFailure } from './setSelectedFailure';

/**
 * Run the selected derived declaration.
 * @param state - The state currently settling; gains or loses the failure of this declaration.
 * @param id - The owning field.
 * @param rule - Its selected derived rule.
 * @param consumed - Rule identity followed by its consumed facts.
 * @returns The raw result or the thrown marker.
 */
export function evaluateSelectedDerived(
  state: State,
  id: number,
  rule: BoundControl,
  consumed: readonly unknown[],
): unknown {
  try {
    const value = rule.expression.evaluate(consumed.slice(1));
    setSelectedFailure(state, id, rule.expression);
    return value;
  } catch (cause) {
    setSelectedFailure(state, id, rule.expression, { cause });
    if (state.instrument) state.instrument.throws++;
    return THREW;
  }
}
