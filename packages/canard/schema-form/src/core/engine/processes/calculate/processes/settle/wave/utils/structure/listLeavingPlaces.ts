import type { State } from '../../../../../structures/state/types/state';
import { isLiveAt } from './relive/isLiveAt';

/**
 * List the places the open layout step takes away: a field shows there and none will. An address that goes on under
 * another type is not one, nor a field whose declarations lose their common type. A field that has yet to take its value
 * never showed: a form that opens shows every field first, and only its conditions have read the data.
 * @param state - The state with every condition and selection of the step decided and no liveness changed yet.
 * @returns The address slots. A place below a listed one may be missing.
 */
export function listLeavingPlaces(state: State): ReadonlySet<number> {
  const places = new Set<number>();
  for (const id of state.work.layoutQueue) {
    const map = state.instanceMap[id];
    const twins = state.selectionAt[id]?.twins ?? [state.local[id]];
    if (
      twins.some(
        (twin) =>
          state.live[map[twin]] && !state.work.entering.has(map[twin]),
      ) &&
      !twins.some((twin) => isLiveAt(state, map[twin]))
    )
      places.add(state.slot[id]);
  }
  return places;
}
