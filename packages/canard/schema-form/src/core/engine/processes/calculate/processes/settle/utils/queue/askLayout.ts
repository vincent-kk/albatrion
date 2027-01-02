import type { State } from '../../../../structures/state/types/state';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import { enqueue } from './enqueue';

/**
 * Let an address choose its field again, where its value decides that. The choice reads the address as a condition does, so it is asked
 * where a wave wakes the readers of what changed (`enqueueChangedReaders`), before a step decides for the values that wait at addresses
 * without a field (`evaluateStructure`), and once such a value is dropped (`completeWave`). No write asks for itself.
 * @param state - The state; queues the selection.
 * @param slot - An address slot whose value changed or waits.
 */
export function askLayout(state: State, slot: number): void {
  const plan = state.selectionAt[slot];
  if (plan && readSelection(state, slot)?.byValue)
    enqueue(state, state.instanceMap[slot][plan.occurrence]);
}
