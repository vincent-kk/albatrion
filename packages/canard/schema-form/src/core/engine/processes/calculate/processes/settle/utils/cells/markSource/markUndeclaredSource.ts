import type { State } from '../../../../../structures/state/types/state';
import { enqueueAddressReaders } from '../../queue/enqueueAddressReaders';
import { markChanged } from '../markChanged';

/**
 * Mark a source in a form whose arrays have positions no declaration covers. Nothing shows at such a position, so its
 * array and the readers of its address learn of the change here.
 * @param mark - The marker of a form without such positions.
 * @param state - The state before the source changes.
 * @param at - The slot about to receive another source.
 */
export function markUndeclaredSource(
  mark: (state: State, at: number) => void,
  state: State,
  at: number,
): void {
  mark(state, at);
  if (!state.template[at]?.isUndeclared) return;
  enqueueAddressReaders(state, at);
  const array = state.parent[at];
  if (state.live[array]) markChanged(state, array);
}
