import type { State } from '../../../../../../structures/state/types/state';
import { countGrowth } from '../../../../utils/instances/countGrowth';

/**
 * Count a recursive property that opened without a value of the input (`countGrowth`).
 * @param state - The state in the layout step.
 * @param id - The property, whose fields were just made.
 * @param isInput - Whether the step is the first one of the caller's input; what is written in a later one comes from a rule.
 * @throws BudgetError when the recursions of the input make more than they may.
 */
export function countOpened(state: State, id: number, isInput: boolean): void {
  const slot = state.slot[id];
  const written = isInput ? state.work.parkedValues.get(slot)?.value : undefined;
  if (state.stored[slot] === undefined && written === undefined)
    countGrowth(state, id, state.contentTemplate[id]);
}
