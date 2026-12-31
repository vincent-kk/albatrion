import type { Held, JoinedNeeds } from '../types/needs';
import { digestWays } from './digestWays';
import { listMentioned } from './listMentioned';

/**
 * Choose the joined condition whose ways are followed next: of those that name something still needed the one with the fewest ways,
 * then with the fewest conditions in them. The order in which they are listed does not count. A hash of the names in them settles a tie
 * (`digestWays`), and a name holds the authored location of its condition, so one that moves to another place can settle it otherwise.
 * @param held - What holds, with the conditions of which no way is chosen.
 * @param unmet - The names of what is still needed.
 */
export function chooseNext(
  { open }: Held,
  unmet: ReadonlySet<string>,
): JoinedNeeds | undefined {
  const useful = open.filter(({ ways }) => {
    const mentioned = listMentioned(ways);
    return [...unmet].some((name) => mentioned.has(name));
  });
  return useful.sort(compareSizes)[0];
}

/** Compare two joined conditions by their ways, then by the conditions these mention, and at last by name, so that the order is the same everywhere. */
const compareSizes = (left: JoinedNeeds, right: JoinedNeeds): number =>
  left.ways.length - right.ways.length ||
  listMentioned(left.ways).size - listMentioned(right.ways).size ||
  (digestWays(left.ways) < digestWays(right.ways) ? -1 : 1);
