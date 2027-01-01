import { compareNumberLists } from '../compute/compareNumberLists';
import type { Arrival, WalkGraph } from './types/walkGraph';
import { compareMeetings } from './utils/compareMeetings';
import { gatherGroups } from './utils/gatherGroups';
import { listArrivals } from './utils/listArrivals';

/**
 * Order the declarations that apply at an address as they are written, each at its last way: of a keyword that a schema shows
 * once the last one written is shown. The last way here is not that of the settings, which counts references the other way round.
 * The walk goes from the last piece to the first and enters a declaration once.
 * @param arrivals - The declarations of the address itself that apply.
 * @param graph - What they refer to and which of their pieces apply.
 * @returns Every declaration that applies with its last way. One that only refers comes before what it refers to.
 */
export function walkWritten<Node>(
  arrivals: readonly Arrival<Node>[],
  { readTarget, readPieces, isBareReference }: WalkGraph<Node>,
): ReadonlyMap<Node, Arrival<Node>> {
  const last = new Map<Node, Arrival<Node>>();
  const gathering = {
    readTarget,
    isBareReference,
    compareRanks: compareNumberLists,
    isPast: (node: Node) => last.has(node),
  };
  const sort = (
    ways: readonly Arrival<Node>[],
    isBeforePieces: boolean,
  ): Arrival<Node>[] =>
    ways
      .slice()
      .sort(
        (left, right) =>
          compareNumberLists(left.rank, right.rank) ||
          compareMeetings(left, right, isBeforePieces),
      );
  const enter = (members: readonly Arrival<Node>[]): void => {
    const group = sort(members, false);
    walkBack(listArrivals(sort(group, true), readPieces));
    // What stands below comes after the declaration, and has been met by now.
    for (const arrival of group.reverse())
      if (!last.has(arrival.node)) last.set(arrival.node, arrival);
  };
  // Of several arrivals at one rank the first given counts, so they are given from the last one on.
  const walkBack = (reached: readonly Arrival<Node>[]): void =>
    gatherGroups(reached.slice().reverse(), gathering)
      .reverse()
      .forEach((chains) =>
        enter(
          chains
            .reverse()
            .flat()
            .filter(({ node }) => !last.has(node)),
        ),
      );
  walkBack(sort(arrivals, false));
  return new Map([...last].reverse());
}
