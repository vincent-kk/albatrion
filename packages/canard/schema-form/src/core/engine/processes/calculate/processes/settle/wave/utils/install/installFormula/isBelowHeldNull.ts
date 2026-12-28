import { OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { hasNullContainerSource } from '../../../../../../structures/state/utils/readings/hasNullContainerSource';

/**
 * Tell whether a field lies below a null the input is to keep, which a value there would replace.
 * @param state - The state in the reaction phase; reads `heldAt`.
 * @param id - The field.
 * @returns Whether the nearest null above it in the objects around it is protected.
 */
export function isBelowHeldNull(state: State, id: number): boolean {
  let up = state.parent[id];
  while (
    up >= 0 &&
    state.kind[up] === OBJECT &&
    !hasNullContainerSource(state, up)
  )
    up = state.parent[up];
  return (
    up >= 0 &&
    state.kind[up] === OBJECT &&
    state.heldAt[state.slot[up]] === state.operation
  );
}
