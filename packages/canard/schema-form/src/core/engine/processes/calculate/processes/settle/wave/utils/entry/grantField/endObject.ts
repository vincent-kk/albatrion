import { OBJECT } from "../../../../../../structures/graph/constants/occurrenceKinds";
import type { State } from "../../../../../../structures/state/types/state";
import { clearHiddenChildren } from "../../../../utils/install/clearHiddenChildren";

/**
 * End the object that an address kept, which takes what its fields kept with it, as an input that writes another value there does. The
 * field that takes the place can be of any type, so every object layout of the address is asked.
 * @param state - The state in the layout step, before the new value is stored; journals the cleared sources.
 * @param id - An occurrence at the address.
 */
export function endObject(state: State, id: number): void {
  const map = state.instanceMap[id];
  for (const twin of state.selectionAt[id]?.twins ?? [state.local[id]])
    if (state.kind[map[twin]] === OBJECT) clearHiddenChildren(state, map[twin]);
}
