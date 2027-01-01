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
    const name = nameDecision(each);
    // Several conditions can wait for one, whose own ones are marked by then.
    if (seen.has(name)) continue;
    seen.add(name);
    markPrerequisites(graph, each.occurrence, seen);
  }
}
