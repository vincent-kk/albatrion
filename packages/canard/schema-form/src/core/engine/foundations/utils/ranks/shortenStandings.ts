import { compareNumberLists } from '../compute/compareNumberLists';
import { compareAlignedRanks } from './compareAlignedRanks';
import { listTellingLevels } from './shortenStandings/listTellingLevels';
import { numberInOrder } from './shortenStandings/numberInOrder';
import type { Standing } from './standing';

/**
 * Write standings shorter, so that whatever extends them compares as before: by rank, by rank with the place of a property left out
 * (`compareAlignedRanks`), and by the references followed where two ranks are equal. In a recursion the ranks grow with every level,
 * and all but the order that they begin in is the same for what lies below.
 * @param standings - Standings that are compared with each other alone, each with one number of references for every level.
 * @returns For each one two steps in place of the part that it shares with none or only by the place of properties: its order by rank
 *   and its order with those places left out. The levels where the references tell two of them apart follow, and then the rest.
 */
export function shortenStandings(
  standings: readonly Standing[],
): readonly Standing[] {
  const shared = measureShared(standings);
  const heads = standings.map(({ rank }, index) =>
    rank.slice(0, 2 * shared[index]),
  );
  const authored = numberInOrder(heads, compareNumberLists);
  const aligned = numberInOrder(heads, compareAlignedRanks);
  const short: Standing[] = [];
  for (const members of listEqual(aligned)) {
    // Those that are equal so far have as many steps, each to a property or a piece like the others.
    const [first] = members;
    const steps = shared[first];
    const telling = listTellingLevels(
      members.map((index) => standings[index].depths),
      steps,
    );
    members.forEach((index, member) => {
      const { rank, depths } = standings[index];
      short[index] = {
        rank: [
          0,
          authored[index],
          1,
          aligned[index],
          // A step to a piece turns the order of the references round, and one to a property does not.
          ...telling.flatMap(({ level }) => [Number(rank[2 * level] !== 0), 0]),
          ...rank.slice(2 * steps),
        ],
        depths: [
          0,
          0,
          ...telling.map(({ orders }) => orders[member]),
          ...depths.slice(steps),
        ],
      };
    });
  }
  return short;
}

/** List the indexes that have one number, for each number. */
function listEqual(numbers: readonly number[]): Iterable<readonly number[]> {
  const equal = new Map<number, number[]>();
  numbers.forEach((number, index) => {
    const known = equal.get(number);
    if (known) known.push(index);
    else equal.set(number, [index]);
  });
  return equal.values();
}

/**
 * Measure the steps of each rank up to the end of the shortest one that it begins with, itself where there is no shorter one. Behind
 * these steps a longer rank and what extends the shorter one are compared.
 */
function measureShared(standings: readonly Standing[]): readonly number[] {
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
