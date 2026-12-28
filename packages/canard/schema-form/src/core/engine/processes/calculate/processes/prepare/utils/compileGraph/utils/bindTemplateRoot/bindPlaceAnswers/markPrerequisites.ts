import type { Graph } from '../../../../../../../structures/graph/types/graph';
import { nameDecision } from './nameDecision';

/**
 * Mark every decision that a condition needs, at any distance.
 * @param graph - The graph that decides them.
 * @param gate - The condition.
 * @param seen - Gains the names of the decisions (`nameDecision`).
 */
export function markPrerequisites(
  graph: Graph,
  gate: number,
  seen: Set<string>,
): void {
  const needed = [
    ...(graph.boundGates?.get(gate)?.prerequisites ?? []),
    ...(graph.gatePrerequisites?.get(gate) ?? []).map((occurrence) => ({
      occurrence,
      negated: false,
    })),
  ];
  for (const each of needed) {
    seen.add(nameDecision(each));
    markPrerequisites(graph, each.occurrence, seen);
  }
}
