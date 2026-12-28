import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { GateBinding } from '../../../../../../structures/graph/types/graphAdmission';
import type { InstanceMap } from '../../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../../structures/state/types/state';
import { toggleReader } from '../../../readers/toggleReader';
import { matchesGateChain } from './connectGates/matchesGateChain';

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
    for (const [site, { local }] of graph.siteGates?.get(0) ?? []) {
      const peer = enclosing?.get(site);
      if (peer === undefined) continue;
      const supplier = state.instanceMap[heldRoot][peer.local];
      (map.forwarded ??= new Map()).set(local, supplier);
      toggleReader(state, supplier, map[local], true);
    }
  }
  for (const [external, binding] of graph.gateBindings ?? []) {
    const suppliers = findSuppliers(state, map[binding.field], binding);
    const index = graph.count + external;
    // All suppliers have the same host. The coordinate also identifies that host for first readings.
    map[index] = suppliers[0];
    if (suppliers.length > 1) (map.gateSuppliers ??= new Map()).set(index, suppliers);
  }
}

/** Index the decisions made at the actual slot of an occurrence. */
function gatesAt(state: State, id: number) {
  const graph = state.template[id];
  return graph.siteGates?.get(graph.slot[state.local[id]]);
}

/** Search from the authored host outwards and keep every matching decision of the first supplying slot. */
function findSuppliers(state: State, at: number, { climbSteps, site }: GateBinding): number[] {
  for (let left = climbSteps; left > 0 && at >= 0; left--) at = state.parent[at];
  const suppliers: number[] = [];
  for (; at >= 0; at = state.parent[at]) {
    for (const { local, chain } of gatesAt(state, at)?.values() ?? [])
      if (matchesGateChain(chain, site)) suppliers.push(state.instanceMap[at][local]);
    if (suppliers.length) return suppliers;
  }
  throw new Error('Missing required gate ' + site[0]);
}
