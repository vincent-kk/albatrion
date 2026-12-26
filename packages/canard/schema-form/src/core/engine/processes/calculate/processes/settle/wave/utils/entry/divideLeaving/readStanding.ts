import type { State } from '../../../../../../structures/state/types/state';
import type { LeavingPlaces } from '../../structure/listLeavingPlaces';

/**
 * How the outermost change around an address reaches it: `leaves` with its place, `new` in an array the input wrote as a
 * whole, where nothing had been declared before, or `stays`.
 */
export type Standing = 'leaves' | 'new' | 'stays';

/**
 * Tell what becomes of the place of a written value.
 * @param state - The state before the liveness of the step changes; reads the arrays the input replaced.
 * @param places - The outermost places the step takes away.
 * @param known - The answers so far; gains one for every address on the way up, so values share their ancestors.
 * @param id - An occurrence at the address.
 * @returns The standing.
 */
export function readStanding(
  state: State,
  places: LeavingPlaces,
  known: Map<number, Standing>,
  id: number,
): Standing {
  const answer = known.get(id);
  if (answer) return answer;
  const parent = state.parent[id];
  let standing: Standing =
    parent < 0 ? 'stays' : readStanding(state, places, known, parent);
  if (standing === 'stays')
    if (state.work.replaced.has(parent)) standing = 'new';
    else if (places.slots.has(state.slot[id]) || places.objects.has(parent))
      standing = 'leaves';
  known.set(id, standing);
  return standing;
}
