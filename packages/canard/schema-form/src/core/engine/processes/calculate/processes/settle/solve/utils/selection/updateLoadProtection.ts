import type { State } from '../../../../../structures/state/types/state';
import type { SelectedFacts } from '../../../../../structures/graph/types/selection';
import { journalWrite } from '../../../utils/journal/journalWrite';

/**
 * Recompute load protection from initial data when type, kinds or formula changes. A field that its conditions have not
 * shown yet is protected as well, because it can appear later in the same load.
 * @param state - The state currently solving.
 * @param slot - Shared mounted source slot.
 * @param next - The selected twin now, or -1 when no declaration admits the field.
 * @param facts - The selection's current rules.
 */
export function updateLoadProtection(state: State, slot: number, next: number, facts: SelectedFacts): void {
  if (!state.loading || !state.loadInitial?.has(slot)) return;
  const isHeld = next >= 0 && state.readAccepted[next](state, next, state.loadInitial.get(slot)) !== undefined;
  if (isHeld) state.protectedSlots.add(slot);
  else state.protectedSlots.delete(slot);
  if (next >= 0) {
    journalWrite(state, state.initialHeld, next, state.initialHeld[next]);
    state.initialHeld[next] = isHeld && facts.derived !== undefined;
  }
}
