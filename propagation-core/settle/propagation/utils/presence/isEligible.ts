import type { Form } from '../../types/form';
import type { Graph } from '../../types/graph';

/**
 * Tell whether a declaration's own gate and any of its branch gates hold; the parent's liveness is checked apart.
 *
 * @param form - the mounted form; reads solved gate values.
 * @param T - the template graph that declares the occurrence.
 * @param l - a local index in `T`.
 * @param m - the instance map of the occurrence, from local index to occurrence id.
 * @returns true when the own gate (if any) is true and, if branch gates exist, at least one is true.
 */
export function isEligible(
  form: Form,
  T: Graph,
  l: number,
  m: number[],
): boolean {
  const own = T.ownGate[l];
  if (own >= 0 && form.solved[m[own]] !== true) return false;
  const gates = T.branchGates[l];
  if (gates === null) return true;
  for (let i = 0; i < gates.length; i++)
    if (form.solved[m[gates[i]]] === true) return true;
  return false;
}
