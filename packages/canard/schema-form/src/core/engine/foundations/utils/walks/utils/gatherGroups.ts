import type { Arrival, WalkGraph } from '../types/walkGraph';

/** How a walk compares and what it need not enter. */
interface Gathering<Node> extends Pick<
  WalkGraph<Node>,
  'readTarget' | 'isBareReference'
> {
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
 * @returns The groups in increasing order, without empty ones. Each lists what every arrival brings, a declaration before what it
 *   refers to.
 */
export function gatherGroups<Node>(
  arrivals: readonly Arrival<Node>[],
  { readTarget, isBareReference, compareRanks, isPast }: Gathering<Node>,
): Arrival<Node>[][][] {
  const sorted = arrivals
    .slice()
    .sort((left, right) => compareRanks(left.rank, right.rank));
  const groups: Arrival<Node>[][][] = [];
  let members = new Set<Node>();
  sorted.forEach((arrival, index) => {
    const { node: head, rank, hops } = arrival;
    if (index === 0 || compareRanks(sorted[index - 1].rank, rank) !== 0) {
      groups.push([]);
      members = new Set();
    }
    const chain: Arrival<Node>[] = [];
    let followed = hops[hops.length - 1];
    for (
      let node: Node | undefined = head;
      node !== undefined && !members.has(node) && !isPast(node);
      node = readTarget(node)
    ) {
      members.add(node);
      const from: Arrival<Node> | undefined = chain[chain.length - 1];
      chain.push(
        from
          ? { node, rank, hops: [...hops.slice(0, -1), followed], from }
          : arrival,
      );
      if (!isBareReference?.(node)) followed++;
    }
    if (chain.length > 0) groups[groups.length - 1].push(chain);
  });
  return groups.filter((group) => group.length > 0);
}
