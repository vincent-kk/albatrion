import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { State } from '../../../../../../structures/state/types/state';
import { readSelection } from '../../../../../../structures/state/utils/selections/readSelection';

/**
 * Tell whether every applied `active` of a field holds and, at an address with several declarations, whether the
 * selection picks this occurrence. The parent's liveness is checked apart.
 * @param state - The mounted form; reads decided conditions and selections.
 * @param graph - The template graph that declares the occurrence.
 * @param local - A local index in the template.
 * @param instanceMap - The instance map of the occurrence, from local index to occurrence id.
 * @returns True when the field's condition (if any) holds and no other occurrence is selected at its address.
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
