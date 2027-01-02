import type { State } from '../../../../../../structures/state/types/state';
import type { LeavingPlaces } from '../../structure/listLeavingPlaces';

/**
 * Tell whether the place of a written value leaves with the open layout step, itself or with a place above it.
 * @param state - The state before the liveness of the step changes.
 * @param places - The outermost places the step takes away.
 * @param known - The answers so far; gains one for every address on the way up, so values share their ancestors.
 * @param id - An occurrence at the address.
 * @returns Whether it leaves.
 */
export function isLeaving(
  state: State,
  places: LeavingPlaces,
  known: Map<number, boolean>,
  id: number,
): boolean {
  if (id < 0) return false;
  const answer = known.get(id);
  if (answer !== undefined) return answer;
  const parent = state.parent[id];
  const leaves =
    isLeaving(state, places, known, parent) ||
    places.slots.has(state.slot[id]) ||
    places.objects.has(parent);
  known.set(id, leaves);
  return leaves;
}
