import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import type { Form } from '../../../../structures/state/types/form';
import type { Graph } from '../../../../structures/graph/types/graph';

/**
 * Tell whether a declaration's own gate and any of its branch gates hold; the parent's liveness is checked apart.
 *
 * @param form - the mounted form; reads solved gate values.
 * @param graph - the template graph that declares the occurrence.
 * @param local - a local index in `T`.
 * @param instanceMap - the instance map of the occurrence, from local index to occurrence id.
 * @param readGate - The decision reader for an empty member at departure.
 * @returns true when the own gate (if any) is true and, if branch gates exist, at least one is true.
 */
export function isEligible(
  form: Form,
  graph: Graph,
  local: number,
  instanceMap: number[],
  readGate?: (id: number) => unknown,
): boolean {
  if (graph.selections?.has(local)) return readSelection(form, instanceMap[local], readGate)?.field === local;
  const own = graph.ownGate[local];
  if (own >= 0 && (readGate ? readGate(instanceMap[own]) : form.solved[instanceMap[own]]) !== true) return false;
  const gates = graph.branchGates[local];
  if (gates === null) return true;
  for (let gateIndex = 0; gateIndex < gates.length; gateIndex++)
    if ((readGate ? readGate(instanceMap[gates[gateIndex]]) : form.solved[instanceMap[gates[gateIndex]]]) === true) return true;
  return false;
}
