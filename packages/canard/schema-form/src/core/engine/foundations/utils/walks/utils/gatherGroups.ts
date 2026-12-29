import type { Arrival, WalkGraph } from '../types/walkGraph';

/** How a walk compares and what it need not enter. */
interface Gathering<Node> extends Pick<WalkGraph<Node>, 'readTarget'> {
  /** Compares two ranks. Arrivals at one rank form a group. */
  readonly compareRanks: (
    left: readonly number[],
    right: readonly number[],
  ) => number;
  /** Tells whether a declaration, and with it all it refers to, has nothing to add any more. */
  readonly isPast: (node: Node) => boolean;
}

/**
 * Put arrivals and what they refer to into groups of one rank, each declaration once.
 * @param arrivals - The arrivals. Of several of one declaration at one rank the first one counts, and with it the first one of
 *   everything it refers to, so a chain of references ends where the group has been already.
 * @param gathering - How to compare, and what to leave out.
 * @returns The groups in increasing order, without empty ones.
 */
export function gatherGroups<Node>(
  arrivals: readonly Arrival<Node>[],
  { readTarget, compareRanks, isPast }: Gathering<Node>,
): Arrival<Node>[][] {
  const sorted = arrivals
    .slice()
    .sort((left, right) => compareRanks(left.rank, right.rank));
  const groups: Arrival<Node>[][] = [];
  let members = new Set<Node>();
  sorted.forEach(({ node: head, rank, hops }, index) => {
    if (index === 0 || compareRanks(sorted[index - 1].rank, rank) !== 0) {
      groups.push([]);
      members = new Set();
    }
    const group = groups[groups.length - 1];
    let followed = hops[hops.length - 1];
    for (
      let node: Node | undefined = head;
      node !== undefined && !members.has(node) && !isPast(node);
      node = readTarget(node), followed++
    ) {
      members.add(node);
      group.push({ node, rank, hops: [...hops.slice(0, -1), followed] });
    }
  });
  return groups.filter((group) => group.length > 0);
}
