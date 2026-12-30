import type { State } from '../../../../structures/state/types/state';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import { enqueue } from '../queue/enqueue';

/**
 * Let every address with a parked value choose its field again, where the value decides that. Asked before a step decides, because the
 * field that appears takes the value, and before the step forgets what no field took, because the address then holds what it had.
 * @param state - The state; queues the selections.
 */
export function askParkedLayouts(state: State): void {
  for (const slot of state.work.parked.keys())
    if (readSelection(state, slot)?.byValue)
      enqueue(
        state,
        state.instanceMap[slot][state.selectionAt[slot]!.occurrence],
      );
}
