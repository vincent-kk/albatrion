import { UNDO } from '../../../constants/journalKinds';
import type { Form } from '../../../../../structures/state/types/form';
import type { SelectedFacts } from '../../../../../structures/graph/types/selection';
import { journalCall } from '../../../utils/journal/journalCall';
import { journalWrite } from '../../../utils/journal/journalWrite';

/**
 * Recompute load protection from initial data when admission, type, kinds or formula changes (MODEL 395).
 * @param form - The form currently solving.
 * @param slot - Shared mounted source slot.
 * @param next - The live twin now, or -1 when not admitted.
 * @param facts - The selection's current rules.
 */
export function updateLoadProtection(form: Form, slot: number, next: number, facts: SelectedFacts): void {
  if (!form.loading || !form.loadInitial?.has(slot)) return;
  const isHeld = next >= 0 && form.live[next] && form.readAccepted[next](form, next, form.loadInitial.get(slot)) !== undefined;
  const wasProtected = form.protectedSlots.has(slot);
  if (wasProtected !== isHeld) {
    setProtected(form, slot, isHeld);
    journalCall(form, UNDO, () => setProtected(form, slot, wasProtected));
  }
  if (next >= 0) {
    journalWrite(form, form.initialHeld, next, form.initialHeld[next]);
    form.initialHeld[next] = isHeld && facts.derived !== undefined;
  }
}

/** Set or clear the slot's load protection. */
function setProtected(form: Form, slot: number, value: boolean): void {
  if (value) form.protectedSlots.add(slot);
  else form.protectedSlots.delete(slot);
}
