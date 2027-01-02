import type { State } from '../../../../structures/state/types/state';
import { enqueue } from './enqueue';

/**
 * Put the formula and the handler of a field on the work list of the next wave, which compares what they observe.
 * @param state - The state; the field may join `ruleQueue` and `handlerQueue`.
 * @param id - A field that appears, starts over or changes its declarations.
 */
export function enqueueRules(state: State, id: number): void {
  const graph = state.template[id];
  const local = state.local[id];
  if (graph.formula[local]) enqueue(state, id);
  if (graph.injectionRules?.has(local)) state.work.handlerQueue.add(id);
}
