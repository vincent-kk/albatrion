import { markChanged } from '../../../utils/cells/markChanged';
import { enqueueReaders } from '../../../utils/queue/enqueueReaders';
import { journalWrite } from '../../../utils/journal/journalWrite';
import type { State } from '../../../../../structures/state/types/state';
import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';

/**
 * Install changed context facts in the current operation and queue their readers (MODEL 216, 337).
 * @param state - The state after the operation opened its journal.
 * @param context - Replacement values addressed by context slot.
 */
export function installContext(state: State, context: Readonly<Record<string, unknown>>): void {
  const rev = state.revision;
  const slots = state.graph.contextSlots;
  for (let slotIndex = 0; slotIndex < slots.length; slotIndex++) {
    const slot = slots[slotIndex][1];
    const value = context[slots[slotIndex][0]];
    // MODEL 63, 203: a context value compares structurally, so an equal new context object changes nothing.
    if (isDeepSame(state.solved[slot], value)) continue;
    journalWrite(state, state.stored, slot, state.stored[slot]);
    journalWrite(state, state.solved, slot, state.solved[slot]);
    journalWrite(state, state.changedAt, slot, state.changedAt[slot]);
    state.stored[slot] = state.solved[slot] = value;
    state.changedAt[slot] = rev;
    if (state.graph.contractGates) markChanged(state, slot);
    enqueueReaders(state, slot);
  }
}
