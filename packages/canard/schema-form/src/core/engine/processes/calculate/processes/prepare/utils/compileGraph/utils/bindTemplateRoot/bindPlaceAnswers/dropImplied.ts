import type { Graph } from '../../../../../../../structures/graph/types/graph';
import type { GateCoordinate } from '../../../../../../../structures/graph/types/selection';
import { markPrerequisites } from './markPrerequisites';
import { nameDecision } from './nameDecision';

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
