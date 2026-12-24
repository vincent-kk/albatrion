import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';

/**
 * Tell whether a name belongs to its field in a row of a list that a condition hides when the input arrives. The
 * conditions of the rows decide nothing there, so every name they could offer is its field's. Those of a hidden object
 * around the list have been decided from the form as it stood, and one that does not hold offers nothing.
 * @param state - The state after the conditions were decided.
 * @param child - The first occurrence at the name.
 * @returns Whether the name belongs to the field.
 */
export function isReservedInRow(state: State, child: number): boolean {
  return isReservedName(state, child, (host) => !liesInHiddenList(state, host));
}
/** Tell whether a hidden list lies between an occurrence and the nearest field that shows. */
function liesInHiddenList(state: State, id: number): boolean {
  for (let up = state.parent[id]; up >= 0 && !state.live[up]; up = state.parent[up])
    if (state.kind[up] === ARRAY) return true;
  return false;
}
