import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { closesFields } from '../../../../../structures/state/utils/readings/closesFields';

/**
 * Tell whether a field lies below a value read whole that the input is to keep, and which a value there would replace.
 * @param state - The state in the reaction phase; reads `heldAt`.
 * @param id - The field.
 * @returns Whether the nearest object above it that closes its fields is protected, among the objects around it.
 */
export function isBelowHeldWhole(state: State, id: number): boolean {
  let up = state.parent[id];
  while (up >= 0 && state.kind[up] === OBJECT && !closesFields(state, up))
    up = state.parent[up];
  return (
    up >= 0 &&
    state.kind[up] === OBJECT &&
    state.heldAt[state.slot[up]] === state.operation
  );
}
