import { LEVEL_SPAN } from '../../../../../../constants/levelSpan';
import type { Graph } from '../../../../../../types/graph';
import { isBehind } from '../../../../isBehind';

/**
 * Gives every member of one completed component the component's rank (MODEL 212, "Order of evaluation and loops":
 * components are solved in a compatible order, each completed before a reader starts). The component is late, ranked
 * after the enclosed regions, when a member is behind (see `isBehind`) or depends on a late occurrence; a late rank
 * counts down from the top level.
 * @param g - The graph being ranked.
 * @param members - The component's members, as popped from the component stack.
 * @param rank - The component's position in completion order.
 * @param late - Per occurrence, whether it is late; set for every member.
 * @param deps - Dependencies of an occurrence of `g` (see `collectDependencies`).
 * @param isNode - Whether an occurrence of `g` takes part in the ranking relation.
 */
export function placeComponent(
  g: Graph,
  members: readonly number[],
  rank: number,
  late: boolean[],
  deps: (id: number) => number[],
  isNode: (r: number) => boolean,
): void {
  let behind = false;
  for (const x of members) {
    if (isBehind(g, x)) behind = true;
    for (const r of deps(x)) if (isNode(r) && late[r]) behind = true;
  }
  for (const x of members) {
    g.rank[x] = behind
      ? (127 - g.level) * LEVEL_SPAN + rank
      : g.level * LEVEL_SPAN + rank;
    late[x] = behind;
  }
}
