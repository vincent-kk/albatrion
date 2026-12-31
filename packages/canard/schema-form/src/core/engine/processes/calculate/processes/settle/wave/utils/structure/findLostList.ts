import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';

/**
 * Find what keeps a value from the place of a field: the outermost list around it that has no value at its position. Only
 * a list in `overlongLists` has such a row, so a caller asks this while there is one.
 * @param state - The state; read only.
 * @param id - The field.
 * @returns The list, or -1 when the place has a value or can take one.
 */
export function findLostList(state: State, id: number): number {
  let lost = -1;
  for (
    let child = id, up = state.parent[id];
    up >= 0;
    child = up, up = state.parent[up]
  )
    if (
      state.kind[up] === ARRAY &&
      state.pos[state.slot[child]] >= state.members[up]
    )
      lost = up;
  return lost;
}
