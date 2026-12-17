import { LEVEL_SPAN } from '../../../../../constants/levelSpan';
import type { Graph } from '../../../../../../../structures/graph/types/graph';
import { isBehind } from '../../../../isBehind';

/**
 * Gives every member of one completed component the component's rank (MODEL 212, "Order of evaluation and loops":
 * components are solved in a compatible order, each completed before a reader starts). The component is late, ranked
 * after the enclosed regions, when a member is behind (see `isBehind`) or depends on a late occurrence; a late rank
 * counts down from the top level.
 * @param graph - The graph being ranked.
 * @param members - The component's members, as popped from the component stack.
 * @param rank - The component's position in completion order.
 * @param late - Per occurrence, whether it is late; set for every member.
 * @param deps - Dependencies of an occurrence of `graph` (see `collectDependencies`).
 * @param isNode - Whether an occurrence of `graph` takes part in the ranking relation.
 */
export function placeComponent(
  graph: Graph,
  members: readonly number[],
  rank: number,
  late: boolean[],
  deps: (id: number) => number[],
  isNode: (occurrence: number) => boolean,
): void {
  let behind = false;
  for (const member of members) {
    if (isBehind(graph, member)) behind = true;
    for (const dependency of deps(member)) if (isNode(dependency) && late[dependency]) behind = true;
  }
  for (const member of members) {
    graph.rank[member] = behind
      ? (127 - graph.level) * LEVEL_SPAN + rank
      : graph.level * LEVEL_SPAN + rank;
    late[member] = behind;
  }
}
