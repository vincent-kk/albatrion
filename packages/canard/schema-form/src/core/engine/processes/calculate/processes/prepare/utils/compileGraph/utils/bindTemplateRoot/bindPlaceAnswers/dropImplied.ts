import type { Graph } from '../../../../../../../structures/graph/types/graph';
import type { GateCoordinate } from '../../../../../../../structures/graph/types/selection';

/**
 * Leave out the conditions of a list that another one needs before it is decided at all, and repeated ones.
 * @param graph - The graph that decides them.
 * @param list - Conditions that have to hold together.
 */
export function dropImplied(
  graph: Graph,
  list: readonly GateCoordinate[],
): readonly GateCoordinate[] {
  const seen = new Set<string>();
  for (const { occurrence } of list) markPrerequisites(graph, occurrence, seen);
  return list.filter((gate) => {
    const name = nameDecision(gate);
    return !seen.has(name) && !!seen.add(name);
  });
}

/** Mark every decision that a condition needs, at any distance. */
function markPrerequisites(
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

/** Name a decision with the polarity asked for. */
const nameDecision = ({ occurrence, negated }: GateCoordinate): string =>
  occurrence + (negated ? '!' : '@');
