import type { State } from '../../../../structures/state/types/state';

/**
 * Tell whether a default filled an address in the current operation (MODEL 245), its own one or that of a container
 * around it: the default opportunity of the field and the source of its slot were both taken in this operation.
 * @param state - The core state after the operation.
 * @param id - A field occurrence.
 */
export function isDefaultFill(state: State, id: number): boolean {
  for (let at = id; at >= 0; at = state.parent[at])
    if (
      state.markedAt[at] === state.operation &&
      state.sourceAt[state.slot[at]] === state.operation
    )
      return true;
  return false;
}
