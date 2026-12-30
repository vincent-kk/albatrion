import type { Held, JoinedNeeds } from '../types/needs';
import { digestWays } from './digestWays';
import { listMentioned } from './listMentioned';

/**
 * Choose the joined condition whose ways are followed next: of those that name something still needed the one with the fewest ways,
 * then with the fewest conditions in them, and what they need settles the rest (`digestWays`). What is written first does not count.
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

const compareSizes = (left: JoinedNeeds, right: JoinedNeeds): number =>
  left.ways.length - right.ways.length ||
  listMentioned(left.ways).size - listMentioned(right.ways).size ||
  (digestWays(left.ways) < digestWays(right.ways) ? -1 : 1);
