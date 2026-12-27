import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { hasPosition } from './hasPosition';

/**
 * Find where a formula's result stops: at the outermost list around the field without a value at its position.
 * @param state - The state in the reaction phase; read only.
 * @param id - The field of the formula.
 * @returns The list, or -1 when the result reaches the field.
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
      !hasPosition(state, up, state.pos[state.slot[child]])
    )
      lost = up;
  return lost;
}
