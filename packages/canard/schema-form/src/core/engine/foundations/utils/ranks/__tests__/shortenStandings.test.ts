import { expect, it } from 'vitest';

import { createRandom } from '../../../../__tests__/fixtures/createRandom';
import { extendStanding } from '../../../../processes/calculate/structures/state/utils/selections/extendStanding';
import { compareNumberLists } from '../../compute/compareNumberLists';
import { compareMeetings } from '../../walks/utils/compareMeetings';
import { compareAlignedRanks } from '../compareAlignedRanks';
import { shortenStandings } from '../shortenStandings';
import type { Standing } from '../standing';

/** Everything the walks ask of two standings: by rank, with the places of properties left out, and by references at one rank. */
const compare = (one: Standing, other: Standing): readonly number[] => {
  const authored = compareNumberLists(one.rank, other.rank);
  const aligned = compareAlignedRanks(one.rank, other.rank);
  const [left, right] = [one, other].map(({ rank, depths }) => ({ node: 0, rank, hops: depths }));
  return [
    authored,
    aligned,
    aligned ? 0 : compareNumberLists(one.depths, other.depths),
    authored ? 0 : compareMeetings(left, right, true),
    authored ? 0 : compareMeetings(left, right, false),
  ].map(Math.sign);
};

it('keeps every comparison of what extends the standings', () => {
  const { int: draw } = createRandom(7);
  const make = (steps: number): Standing => ({
    rank: Array.from({ length: steps }, () => [draw(2), draw(2)]).flat(),
    depths: Array.from({ length: steps + 1 }, () => draw(2)),
  });
  const seen = new Set<string>();
  for (let round = 0; round < 4000; round++) {
    const { rank, depths } = make(4);
    // Most of them begin alike, so that some are the beginning of others or differ in a place or a reference alone.
    const standings = Array.from({ length: 2 + draw(3) }, () => {
      const steps = draw(5);
      const begun = { rank: rank.slice(0, 2 * steps), depths: depths.slice(0, steps + 1) };
      const at = draw(steps + 1);
      begun.depths = begun.depths.map((followed, level) => (level === at ? draw(2) : followed));
      begun.rank = begun.rank.map((step, index) => (index === 2 * at + 1 ? draw(2) : step));
      return extendStanding(begun, make(draw(3)));
    });
    const short = shortenStandings(standings);
    const [left, right] = [draw(standings.length), draw(standings.length)];
    const [one, other] = [make(draw(3)), make(draw(3))];
    const before = compare(extendStanding(standings[left], one), extendStanding(standings[right], other));
    const after = compare(extendStanding(short[left], one), extendStanding(short[right], other));
    expect(after, JSON.stringify({ standings, left, right, one, other })).toEqual(before);
    seen.add(before.join());
  }
  // Each answer comes, also those that only the references give.
  expect(seen.size).toBeGreaterThan(12);
});

it('leaves out what a recursion adds with every level', () => {
  const [near, deep] = [2, 200].map((levels) =>
    shortenStandings(
      [0, 1].map((branch) => ({
        rank: Array.from({ length: levels }, () => [1, branch, 0, 0]).flat(),
        depths: new Array<number>(2 * levels + 1).fill(1),
      })),
    ),
  );
  expect(deep).toEqual(near);
});
