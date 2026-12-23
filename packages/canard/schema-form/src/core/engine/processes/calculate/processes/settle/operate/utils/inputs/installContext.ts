import type { State } from '../../../../../structures/state/types/state';
import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';
import { markChanged } from '../../../utils/cells/markChanged';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { enqueueReaders } from '../../../utils/queue/enqueueReaders';

/**
 * Install changed context facts in the current operation and queue their readers.
 * @param state - The state after the operation opened its journal.
 * @param context - Replacement values addressed by context slot.
 */
export function installContext(
  state: State,
  context: Readonly<Record<string, unknown>>,
): void {
  const slots = state.graph.contextSlots;
  for (let slotIndex = 0; slotIndex < slots.length; slotIndex++) {
    const slot = slots[slotIndex][1];
    const value = context[slots[slotIndex][0]];
    // A context value compares structurally, so an equal new context object changes nothing.
    if (isDeepSame(state.solved[slot], value)) continue;
    journalWrite(state, state.stored, slot, state.stored[slot]);
    journalWrite(state, state.solved, slot, state.solved[slot]);
    state.stored[slot] = state.solved[slot] = value;
    if (state.graph.contractGates) markChanged(state, slot);
    enqueueReaders(state, slot);
  }
}
