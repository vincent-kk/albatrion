import type { Graph } from '../../types/graph';

/**
 * Lists the gates deciding an occurrence's liveness: its own, its branch gates, and those of its ancestors.
 * @param g - A graph with its parent links and gates set.
 * @param id - An occurrence local to `g`.
 * @returns Gate ids, from `id` upwards to the root, possibly empty.
 */
export function collectGateChain(g: Graph, id: number): number[] {
  const out: number[] = [];
  for (let at = id; at >= 0; at = g.parent[at]) {
    const plan = g.selections?.get(at);
    if (plan?.affectsLiveness) out.push(plan.occurrence);
    if (g.ownGate[at] >= 0) out.push(g.ownGate[at]);
    for (const b of g.branchGates[at] ?? []) out.push(b);
  }
  return out;
}
