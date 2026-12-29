import { compareNumberLists } from '../compute/compareNumberLists';
import type { Arrival, WalkGraph } from './types/walkGraph';
import { gatherGroups } from './utils/gatherGroups';
import { listArrivals } from './utils/listArrivals';

/**
 * Order the declarations that apply at an address as they are written: each at its first way. A declaration comes before its
 * pieces here, so one that is met again while they are followed is entered again: it can bring what they hold to an earlier
 * place. It is left out only once all its pieces have been followed.
 * @param arrivals - The declarations of the address itself that apply.
 * @param graph - What they refer to and which of their pieces apply.
 * @param isTargetFirst - Whether the target of a reference comes before the declaration that refers to it, as fields are laid
 *   out, or after it, as the first type is looked for. The pieces of the target come first either way.
 * @returns Every declaration that applies with its first way.
 */
export function walkAuthored<Node>(
  arrivals: readonly Arrival<Node>[],
  { readTarget, readPieces }: WalkGraph<Node>,
  isTargetFirst: boolean,
): ReadonlyMap<Node, Arrival<Node>> {
  const first = new Map<Node, Arrival<Node>>();
  const complete = new Set<Node>();
  const gathering = {
    readTarget,
    compareRanks: compareNumberLists,
    isPast: (node: Node) => complete.has(node),
  };
  const enter = (members: readonly Arrival<Node>[]): void => {
    const group = members
      .filter(({ node }) => !complete.has(node))
      .sort((left, right) => compareNumberLists(right.hops, left.hops));
    for (const arrival of isTargetFirst ? group : group.slice().sort(compareChains))
      if (!first.has(arrival.node)) first.set(arrival.node, arrival);
    walk(listArrivals(group, readPieces));
    for (const { node } of group) complete.add(node);
  };
  const walk = (reached: readonly Arrival<Node>[]): void =>
    gatherGroups(reached, gathering).forEach(enter);
  walk(
    arrivals
      .slice()
      .sort((left, right) => compareNumberLists(right.hops, left.hops)),
  );
  return first;
}

/** Order arrivals at one rank with the pieces of a target first, and every chain of references from its beginning. */
const compareChains = (
  { hops: left }: Arrival<unknown>,
  { hops: right }: Arrival<unknown>,
): number =>
  compareNumberLists(right.slice(0, -1), left.slice(0, -1)) ||
  left[left.length - 1] - right[right.length - 1];
