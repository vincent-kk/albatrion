import type { State } from '../../../../../../structures/state/types/state';
import { installAt } from '../../../../utils/install/installAt';

/**
 * End a write that goes past the length of a list. It makes no row, but the containers on its way, so a list without a
 * value becomes an empty one. The value of a hidden list can wait in `parkedValues`.
 * @param state - The state in the reaction phase; journals the source.
 * @param array - The list; its containers are open for the write.
 */
export function finishAtList(state: State, array: number): void {
  const slot = state.slot[array];
  const waiting = state.work.parkedValues.get(slot);
  const value = waiting ? waiting.value : state.stored[slot];
  if (!Array.isArray(value)) installAt(state, array, [], 'rule');
}
