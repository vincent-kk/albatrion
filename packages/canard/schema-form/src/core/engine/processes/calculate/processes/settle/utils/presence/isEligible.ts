import type { Graph } from '../../../../structures/graph/types/graph';
import type { State } from '../../../../structures/state/types/state';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';

/**
 * Tell whether every applied `active` of a field holds and, at an address with several declarations, whether the
 * selection picks this occurrence. The parent's liveness is checked apart.
 *
 * @param state - the mounted form; reads solved gate values and selections.
 * @param graph - the template graph that declares the occurrence.
 * @param local - a local index in `graph`.
 * @param instanceMap - the instance map of the occurrence, from local index to occurrence id.
 * @returns true when the field's gate (if any) is true and no other occurrence is selected at its address.
 */
export function isEligible(
  state: State,
  graph: Graph,
  local: number,
  instanceMap: number[],
): boolean {
  const own = graph.ownGate[local];
  if (own >= 0 && state.solved[instanceMap[own]] !== true) return false;
  return (
    !graph.selections?.has(local) ||
    readSelection(state, instanceMap[local])?.field === local
  );
}
