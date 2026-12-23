import { THREW } from '../../../constants/threw';
import type { State } from '../../../../../structures/state/types/state';
import type { BoundControl } from '../../../../../structures/graph/types/selection';
import { isRequest } from '../evaluate/isRequest';
import { setSelectedFailure } from './setSelectedFailure';

/**
 * Evaluate the selected derived declaration and protect the source installed by a load.
 * @param state - The state currently solving.
 * @param id - The owning field.
 * @param rule - Its selected derived rule.
 * @param consumed - Rule identity followed by its consumed facts.
 * @returns The resulting source or the thrown marker.
 */
export function evaluateSelectedDerived(state: State, id: number, rule: BoundControl, consumed: readonly unknown[]): unknown {
  const held = state.stored[state.slot[id]];
  try {
    const value = rule.expression.evaluate(consumed.slice(1));
    setSelectedFailure(state, id, rule.expression);
    return isRequest(value) && !(state.loading && state.initialHeld[id]) ? value : held;
  } catch (cause) {
    setSelectedFailure(state, id, rule.expression, { cause });
    if (state.instrument) state.instrument.throws++;
    return THREW;
  }
}
