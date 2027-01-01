import { compareAlignedRanks } from '../compareAlignedRanks';
import type { Standing } from '../standing';

/**
 * Measure the steps of each rank up to the end of the shortest one that it begins with, itself where there is no shorter one. Behind
 * these steps a longer rank and what extends the shorter one are compared.
 */
export function measureShared(standings: readonly Standing[]): readonly number[] {
  const order = standings
    .map((_, index) => index)
    .sort((left, right) =>
      compareAlignedRanks(standings[left].rank, standings[right].rank),
    );
  const shared: number[] = [];
  let head: readonly number[] | undefined;
  for (const index of order) {
    const { rank } = standings[index];
    if (!head || compareAlignedRanks(rank.slice(0, head.length), head) !== 0)
      head = rank;
    shared[index] = head.length / 2;
  }
  return shared;
}
