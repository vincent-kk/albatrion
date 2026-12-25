import { FLAG, SELECTION } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { collectGateChain } from './collectGateChain';

/**
 * Record selected control and attachment dependencies in the ranking relation.
 * @param graph - The graph with bound selections and expression reads.
 * @param id - A ranking-relation occurrence.
 * @param dependencies - Gains the selector and the gates affecting its liveness.
 */
export function readSelectionDependencies(graph: Graph, id: number, dependencies: number[]): void {
  if (graph.kind[id] === FLAG) {
    const owner = graph.owner[id];
    const plan = graph.selections?.get(owner);
    if (plan) dependencies.push(...collectGateChain(graph, owner));
    if (plan && plan.occurrence >= 0) dependencies.push(plan.occurrence);
  }
  const plan = graph.selections?.get(id);
  if (plan?.affectsOutput && graph.kind[id] !== SELECTION) dependencies.push(plan.occurrence);
}
