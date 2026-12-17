import type { Graph } from '../../../structures/graph/types/graph';

/**
 * Lists the gates deciding an occurrence's liveness: its own, its branch gates, and those of its ancestors.
 * @param graph - A graph with its parent links and gates set.
 * @param id - An occurrence local to `graph`.
 * @returns Gate ids, from `id` upwards to the root, possibly empty.
 */
export function collectGateChain(graph: Graph, id: number): number[] {
  const out: number[] = [];
  for (let at = id; at >= 0; at = graph.parent[at]) {
    const plan = graph.selections?.get(at);
    if (plan?.affectsLiveness) out.push(plan.occurrence);
    if (graph.ownGate[at] >= 0) out.push(graph.ownGate[at]);
    for (const branchGate of graph.branchGates[at] ?? []) out.push(branchGate);
  }
  return out;
}
