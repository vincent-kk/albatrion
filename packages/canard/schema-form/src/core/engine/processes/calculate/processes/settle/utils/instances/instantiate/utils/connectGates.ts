import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { GateBinding } from '../../../../../../structures/graph/types/graphAdmission';
import type { InstanceMap } from '../../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../../structures/state/types/state';
import { toggleReader } from '../../../readers/toggleReader';

/**
 * Connect the instance to decisions on its enclosing shell and actual ancestor path.
 * @param state - The mounted tree, with the shell still in its enclosing graph.
 * @param graph - The newly allocated template.
 * @param map - Its local and external coordinates, completed before reader registration.
 * @param heldRoot - The shell shared by a property region and its enclosing graph.
 */
export function connectGates(
  state: State,
  graph: Graph,
  map: InstanceMap,
  heldRoot?: number,
): void {
  if (heldRoot !== undefined) {
    const enclosing = gatesAt(state, heldRoot);
    for (const [site, local] of graph.siteGates?.get(0) ?? []) {
      const peer = enclosing?.get(site);
      if (peer === undefined) continue;
      const supplier = state.instanceMap[heldRoot][peer];
      (map.forwarded ??= new Map()).set(local, supplier);
      toggleReader(state, supplier, map[local], true);
    }
  }
  for (const [external, binding] of graph.gateBindings ?? [])
    map[graph.count + external] = findSupplier(state, map[binding.field], binding);
}

/** Index the decisions made at the actual slot of an occurrence. */
function gatesAt(state: State, id: number) {
  const graph = state.template[id];
  return graph.siteGates?.get(graph.slot[state.local[id]]);
}

/** The first eligible host is the one reached by the authored climb. */
function findSupplier(state: State, at: number, { climbSteps, site }: GateBinding): number {
  for (let left = climbSteps; left > 0 && at >= 0; left--) at = state.parent[at];
  for (; at >= 0; at = state.parent[at]) {
    const gate = gatesAt(state, at)?.get(site);
    if (gate !== undefined) return state.instanceMap[at][gate];
  }
  throw new Error('Missing required gate ' + site);
}
