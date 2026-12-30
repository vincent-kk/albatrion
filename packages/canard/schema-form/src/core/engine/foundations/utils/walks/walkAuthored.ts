import { compareNumberLists } from '../compute/compareNumberLists';
import type { Arrival, WalkGraph } from './types/walkGraph';
import { compareMeetings } from './utils/compareMeetings';
import { gatherGroups } from './utils/gatherGroups';
import { listArrivals } from './utils/listArrivals';

/**
 * Order the declarations that apply at an address as they are written: each at its first way. A declaration comes before its
 * pieces here, so one that is met again while they are followed is entered again: it can bring what they hold to an earlier
 * place. It is left out only once all its pieces have been followed.
 * @param arrivals - The declarations of the address itself that apply.
 * @param graph - What they refer to and which of their pieces apply.
 * @param isTargetFirst - Whether the target of a reference comes before the declaration that refers to it, as the names of one
 *   rank do, or both stand as they are met (`compareMeetings`), as the first type is looked for. Neither is the layout of
 *   fields, where the whole target goes first with its pieces.
 * @returns Every declaration that applies with its first way.
 */
export function walkAuthored<Node>(
  arrivals: readonly Arrival<Node>[],
  { readTarget, readPieces, isBareReference }: WalkGraph<Node>,
  isTargetFirst: boolean,
): ReadonlyMap<Node, Arrival<Node>> {
  const first = new Map<Node, Arrival<Node>>();
  const complete = new Set<Node>();
  const gathering = {
    readTarget,
    isBareReference,
    compareRanks: compareNumberLists,
    isPast: (node: Node) => complete.has(node),
  };
  const sort = (
    ways: readonly Arrival<Node>[],
    isBeforePieces: boolean,
  ): Arrival<Node>[] =>
    ways.slice().sort(
      (left, right) =>
        // References tell two ways of one rank apart and say nothing across ranks.
        compareNumberLists(left.rank, right.rank) ||
        (isTargetFirst
          ? compareNumberLists(right.hops, left.hops)
          : compareMeetings(left, right, isBeforePieces)),
    );
  const enter = (members: readonly Arrival<Node>[]): void => {
    const group = members.filter(({ node }) => !complete.has(node));
    for (const arrival of sort(group, false))
      if (!first.has(arrival.node)) first.set(arrival.node, arrival);
    walk(listArrivals(sort(group, true), readPieces));
    for (const { node } of group) complete.add(node);
  };
  const walk = (reached: readonly Arrival<Node>[]): void =>
    gatherGroups(reached, gathering).forEach((chains) => enter(chains.flat()));
  walk(sort(arrivals, false));
  return first;
}
