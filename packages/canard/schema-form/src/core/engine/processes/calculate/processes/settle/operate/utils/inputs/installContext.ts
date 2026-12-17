import { markChanged } from '../../../utils/cells/markChanged';
import { enqueueReaders } from '../../../utils/queue/enqueueReaders';
import { journalWrite } from '../../../utils/journal/journalWrite';
import type { Form } from '../../../../../structures/state/types/form';
import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';

/**
 * Install changed context facts in the current operation and queue their readers (MODEL 216, 337).
 * @param form - The form after the operation opened its journal.
 * @param context - Replacement values addressed by context slot.
 */
export function installContext(form: Form, context: Readonly<Record<string, unknown>>): void {
  const rev = form.revision;
  const slots = form.graph.contextSlots;
  for (let slotIndex = 0; slotIndex < slots.length; slotIndex++) {
    const slot = slots[slotIndex][1];
    const value = context[slots[slotIndex][0]];
    // MODEL 63, 203: a context value compares structurally, so an equal new context object changes nothing.
    if (isDeepSame(form.solved[slot], value)) continue;
    journalWrite(form, form.stored, slot, form.stored[slot]);
    journalWrite(form, form.solved, slot, form.solved[slot]);
    journalWrite(form, form.changedAt, slot, form.changedAt[slot]);
    form.stored[slot] = form.solved[slot] = value;
    form.changedAt[slot] = rev;
    if (form.graph.contractGates) markChanged(form, slot);
    enqueueReaders(form, slot);
  }
}
