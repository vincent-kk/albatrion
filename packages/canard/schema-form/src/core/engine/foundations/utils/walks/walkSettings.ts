import { compareNumberLists } from '../compute/compareNumberLists';
import { compareAlignedRanks } from '../ranks/compareAlignedRanks';
import type { Arrival, WalkGraph } from './types/walkGraph';
import { gatherGroups } from './utils/gatherGroups';
import { listArrivals } from './utils/listArrivals';

/**
 * Order the declarations that apply at an address as their settings replace each other: each at its last way. The walk goes
 * from the last piece to the first and enters a declaration once, so its cost follows the declarations and what they state and
 * not the number of ways to them.
 * @param arrivals - The declarations of the address itself that apply.
 * @param graph - What they refer to and which of their pieces apply.
 * @returns Every declaration that applies with its last way, the one whose settings win at the end. Of two at one rank that is
 *   the one with fewer references followed.
 */
export function walkSettings<Node>(
  arrivals: readonly Arrival<Node>[],
  { readTarget, readPieces, isBareReference }: WalkGraph<Node>,
): ReadonlyMap<Node, Arrival<Node>> {
  const last = new Map<Node, Arrival<Node>>();
  const gathering = {
    readTarget,
    isBareReference,
    compareRanks: compareAlignedRanks,
    isPast: (node: Node) => last.has(node),
  };
  const enter = (members: readonly Arrival<Node>[]): void => {
    const group = members
      .filter(({ node }) => !last.has(node))
      .sort((left, right) => compareNumberLists(left.hops, right.hops));
    if (!group.length) return;
    walkBack(listArrivals(group, readPieces));
    // What stands below comes after the declaration, and has been met by now.
    for (const arrival of group)
      if (!last.has(arrival.node)) last.set(arrival.node, arrival);
  };
  const walkBack = (reached: readonly Arrival<Node>[]): void =>
    gatherGroups(reached, gathering)
      .reverse()
      .forEach((chains) => enter(chains.flat()));
  walkBack(
    arrivals
      .slice()
      .sort((left, right) => compareNumberLists(left.hops, right.hops)),
  );
  return new Map([...last].reverse());
}
