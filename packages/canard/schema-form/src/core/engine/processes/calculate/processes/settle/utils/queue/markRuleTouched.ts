import type { State } from '../../../../structures/state/types/state';

/**
 * Record a rule field whose reading or attachment changed, once per injection layer.
 * @param state - The state; appends to `ruleTouched` and stamps `touchedAt` with the current layer.
 * @param id - A rule field's occurrence id.
 */
export function markRuleTouched(state: State, id: number) {
  if (state.touchedAt[id] === state.layer) return;
  state.touchedAt[id] = state.layer;
  state.ruleTouched.push(id);
}
