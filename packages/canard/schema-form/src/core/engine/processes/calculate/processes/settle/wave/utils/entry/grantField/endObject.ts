import { OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { clearHiddenChildren } from '../../../../utils/install/clearHiddenChildren';

/**
 * End an object in every layout of its address, since the field that takes the place can be of any type.
 * @param state - The state; journals the cleared sources of the hidden names.
 * @param id - An occurrence at the address.
 */
export function endObject(state: State, id: number): void {
  const map = state.instanceMap[id];
  for (const twin of state.selectionAt[id]?.twins ?? [state.local[id]])
    if (state.kind[map[twin]] === OBJECT) clearHiddenChildren(state, map[twin]);
}
