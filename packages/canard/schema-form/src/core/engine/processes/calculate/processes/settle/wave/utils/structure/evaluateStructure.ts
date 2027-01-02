import type { State } from '../../../../../structures/state/types/state';
import { decide } from './evaluateStructure/decide';

/**
 * Decide every reached condition and selection from the values as the fields read them now, except those of a row that
 * has ended. Nothing takes effect here: a condition may read a field that the same decision hides, so the layout waits
 * until all of them are decided.
 * @param state - The state after a publication; empties `heap`, fills `layoutQueue` and `selectedFacts`.
 * @returns Whether the layout step has something to do.
 */
export function evaluateStructure(state: State): boolean {
  const { heap } = state.work;
  if (heap.size > 0) heap.takeEach(state, decide);
  // A condition reached from now on belongs to the next layout step.
  state.revision++;
  return state.work.layoutQueue.size > 0 || state.work.selectedFacts.size > 0;
}
