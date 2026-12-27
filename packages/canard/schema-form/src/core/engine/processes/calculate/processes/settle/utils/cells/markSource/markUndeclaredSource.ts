import type { State } from '../../../../../structures/state/types/state';
import { markChanged } from '../markChanged';
import { markSource } from '../markSource';

/**
 * Mark a source in a form whose arrays have positions no declaration covers. Nothing shows at such a position, so its
 * array learns of the change here.
 * @param state - The state before the source changes.
 * @param at - The slot about to receive another source.
 */
export function markUndeclaredSource(state: State, at: number): void {
  markSource(state, at);
  if (!state.template[at]?.isUndeclared) return;
  const array = state.parent[at];
  if (state.live[array]) markChanged(state, array);
}
