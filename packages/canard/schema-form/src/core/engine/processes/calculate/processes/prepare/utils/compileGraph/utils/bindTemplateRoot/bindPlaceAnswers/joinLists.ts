import type { Graph } from '../../../../../../../structures/graph/types/graph';
import type { GateCoordinate } from '../../../../../../../structures/graph/types/selection';
import { markPrerequisites } from './markPrerequisites';
import { nameDecision } from './nameDecision';
import { nameLists } from './nameLists';

/**
 * Shorten what an answer asks: a list that needs more than another one adds nothing, and neither do the ways to a
 * condition that waits for one of them already.
 * @param graph - The graph that decides the conditions.
 * @param conditionLists - The lists, one of which has to hold.
 * @param known - The occurrences that join lists already, by what they join (`nameLists`).
 * @returns Lists that hold exactly when the given ones do.
 */
export function joinLists(
  graph: Graph,
  conditionLists: readonly (readonly GateCoordinate[])[],
  known: ReadonlyMap<string, number>,
): readonly (readonly GateCoordinate[])[] {
  const named = conditionLists.map((list) => list.map(nameDecision));
  const lists = conditionLists.filter((_, index) =>
    named.every(
      (other, at) =>
        at === index ||
        !other.every((name) => named[index].includes(name)) ||
        (other.length === named[index].length && at > index),
    ),
  );
  if (lists.length < 2) return lists;
  const isShared = (gate: GateCoordinate) =>
    lists.every((list) => list.map(nameDecision).includes(nameDecision(gate)));
  const shared = lists[0].filter(isShared);
  const ways = known.get(
    nameLists(lists.map((list) => list.filter((gate) => !isShared(gate)))),
  );
  if (ways === undefined) return lists;
  const needed = new Set<string>();
  for (const { occurrence } of shared)
    markPrerequisites(graph, occurrence, needed);
  return needed.has(nameDecision({ occurrence: ways, negated: false }))
    ? [shared]
    : lists;
}
