import type { State } from '../../../../../structures/state/types/state';
import { askLayout } from '../../../utils/queue/askLayout';
import { decide } from './evaluateStructure/decide';

/**
 * Decide every reached condition and selection from the values as the fields read them now, except those of a row that
 * has ended. Nothing takes effect here: a condition may read a field that the same decision hides, so the layout waits
 * until all of them are decided.
 * @param state - The state after a publication; empties `heap`, fills `layoutQueue` and `selectedFacts`.
 * @param isInput - Whether the step is the first one of the caller's input, whose values go before what an address kept.
 * @returns Whether the layout step has something to do.
 */
export function evaluateStructure(state: State, isInput: boolean): boolean {
  const { heap } = state.work;
  for (const slot of state.work.parkedValues.keys()) askLayout(state, slot);
  if (heap.size > 0)
    heap.takeEach(state, (current, id) => decide(current, id, isInput));
  // A condition reached from now on belongs to the next layout step.
  state.revision++;
  return state.work.layoutQueue.size > 0 || state.work.selectedFacts.size > 0;
}
