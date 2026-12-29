import { describe, expect, it } from 'vitest';

import type { Relation } from '../../../../../../../../../structures/graph/types/relation';
import type { RootSite } from '../../../../../../../types/templatePlace';
import { arrangeSites } from '../arrangeSites';
import { relateSites } from '../relateSites';

const relate = (authoredOrder: number, settingOrder: number): Relation => ({
  authoredOrder,
  settingOrder,
  referenceOrder: 0,
  besideOrder: 0,
});
const [BEFORE, BESIDE] = [relate(-1, -1), relate(0, 0)];
/** Declarations by address, in the order of the ways that rank them. */
const listSites = (addresses: readonly string[]) =>
  addresses.map((address): RootSite => ({ address, ways: [] }));
/** Counts the comparisons of declarations of which only those with one rank do not stand apart. */
const compareByRank = (rankOf: (address: string) => number) => {
  const count = { compared: 0, asked: 0 };
  const read = ({ address }: RootSite) => rankOf(address);
  return {
    count,
    isBefore: (left: RootSite, right: RootSite) => {
      count.compared++;
      return read(left) < read(right);
    },
    listRelations: () => {
      count.asked++;
      return [BESIDE];
    },
  };
};
const countTo = (count: number) => Array.from({ length: count }, (_, at) => at);

describe('the pairs of root declarations whose order something has to tell', () => {
  it('are none among declarations in one order, for one comparison each', () => {
    const sites = listSites(countTo(1000).map((at) => `#/${at}`));
    const comparer = compareByRank((address) => Number(address.slice(2)));
    expect(relateSites(sites, comparer)).toEqual([]);
    expect(comparer.count).toEqual({ compared: 999, asked: 0 });
  });

  it('are the ones beside each other, for a few comparisons each', () => {
    // A reference and its target share a rank.
    const sites = listSites(countTo(1000).map((at) => `#/${at >> 1}/${at % 2}`));
    const comparer = compareByRank((address) => Number(address.split('/')[1]));
    const related = relateSites(sites, comparer);
    expect(related.map(({ left, right }) => [left.address, right.address])).toEqual(
      countTo(500).map((at) => [`#/${at}/0`, `#/${at}/1`]),
    );
    expect(comparer.count.asked).toBe(500);
    expect(comparer.count.compared).toBeLessThan(3 * sites.length);
  });

  it('reach over the declarations between, where one of several ways comes behind them', () => {
    // `a` has a way before all others and one behind `c`.
    const spans: Readonly<Record<string, readonly [number, number]>> = {
      a: [0, 3], b: [1, 1], c: [2, 2], d: [4, 4], e: [5, 5],
    };
    let compared = 0;
    const pairs = relateSites(listSites(Object.keys(spans)), {
      isBefore: (left, right) => {
        compared++;
        return spans[left.address][1] < spans[right.address][0];
      },
      listRelations: () => [BEFORE, BESIDE],
    });
    expect(pairs.map(({ left, right }) => left.address + right.address)).toEqual(['ab', 'ac']);
    // `e` stands behind `d`, which stands behind all.
    expect(compared).toBe(1 + 2 + 3 + 1);
  });
});

it('puts declarations whose order the place tells by address, and leaves the others where they are', () => {
  const sites = listSites(['d', 'c', 'b', 'a']);
  const [d, c, b, a] = sites;
  const arrange = (...pairs: (readonly [RootSite, RootSite, ...Relation[]])[]) =>
    arrangeSites(
      sites,
      pairs.map(([left, right, ...relations]) => ({ left, right, relations })),
    )
      .map(({ address }) => address)
      .join('');
  expect(arrange()).toBe('dcba');
  expect(arrange([d, c, BESIDE])).toBe('cdba');
  expect(arrange([d, c, BEFORE, BESIDE], [d, b, BEFORE, BESIDE], [c, b, BESIDE])).toBe('bcda');
  // `a` is tied to the first one alone, so what stands between keeps it back.
  expect(arrange([d, a, BESIDE])).toBe('dcba');
  // One relation that sets the two apart is no tie, whichever comes first.
  expect(arrange([d, c, relate(1, -1)], [b, a, BESIDE])).toBe('dcab');
});
