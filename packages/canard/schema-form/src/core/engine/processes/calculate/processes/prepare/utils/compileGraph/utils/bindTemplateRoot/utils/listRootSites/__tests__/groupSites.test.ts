import { describe, expect, it, vi } from 'vitest';

import { placeStanding } from '../../../../../../../../../structures/state/utils/selections/placeStanding';
import type {
  RootSite,
  RootWay,
  TemplateOrder,
} from '../../../../../../../types/templatePlace';
import { NO_ORDER } from '../../../noOrder';
import { listStands } from '../../listStands';
import * as ways from '../../relateWays';
import { groupSites } from '../groupSites';
import { relateSites } from '../relateSites';

interface Way {
  rank: number[];
  depths?: number[];
  under?: string[];
  root?: number;
}
let position = 0;
const way = (
  { rank, depths = [0], under = [], root = -1 }: Way,
  above?: TemplateOrder,
): RootWay => {
  const standing = { rank, depths, root, position: position++ };
  const order = { ...(above ?? NO_ORDER), read: new Map<number, number>() };
  return {
    candidate: 0,
    contributions: [],
    conditions: [],
    conditionNames: under,
    standing,
    placed: placeStanding(standing, order, () => undefined),
    layoutPlace: 0,
  };
};
/** Root declarations by address, with the ways to each. The ways stand by rank where they are listed so. */
const listSites = (
  ways: Readonly<Record<string, Way[]>>,
  above?: TemplateOrder,
): RootSite[] => {
  const all = Object.entries(ways)
    .flatMap(([address, list]) => list.map((each) => ({ address, each })))
    .sort((left, right) => compare(left.each, right.each))
    .map(({ address, each }) => ({ address, way: way(each, above) }));
  return Object.keys(ways).map((address) => {
    const site = {
      address,
      ways: all
        .filter((each) => each.address === address)
        .map((each) => each.way),
    };
    return { ...site, stands: listStands(site, above) };
  });
};
const compare = (
  { rank: left, depths: one = [0] }: Way,
  { rank: right, depths: other = [0] }: Way,
) =>
  left.map((step, at) => step - (right[at] ?? -1)).find(Boolean) ??
  (left.length - right.length || one[0] - other[0]);
const at = (index: number, more: Partial<Way> = {}): Way => ({
  rank: [1, index],
  ...more,
});
const names = (sites: readonly RootSite[]) =>
  sites.map(({ address }) => address).join('');
const divide = (sites: readonly RootSite[], above?: TemplateOrder) =>
  groupSites(sites, above).map(
    ({ fixed, changing }) =>
      names(fixed) + (changing.length ? '|' + names(changing) : ''),
  );

describe('the groups of the root declarations of a template', () => {
  it('hold one declaration each where all stand in one order', () => {
    expect(divide(listSites({ a: [at(0)], b: [at(1)], c: [at(2)] }))).toEqual([
      'a',
      'b',
      'c',
    ]);
  });

  it('hold what a way before and one behind them reach over, by address where the order can change', () => {
    const [a, b] = [['/a'], ['/b']];
    expect(
      divide(
        listSites({
          x: [at(0)],
          d: [at(1, { under: a }), at(4, { under: b })],
          c: [at(2)],
          e: [at(3)],
          y: [at(5)],
        }),
      ),
    ).toEqual(['x', 'ce|d', 'y']);
    expect(
      divide(
        listSites({
          d: [at(0, { under: a }), at(3, { under: b })],
          c: [at(1, { under: b }), at(4, { under: a })],
        }),
      ),
    ).toEqual(['|cd']);
  });

  it('leave out a way that never counts, so a last way without conditions fixes a declaration', () => {
    expect(
      divide(listSites({ d: [at(0, { under: ['/a'] }), at(2)], c: [at(1)] })),
    ).toEqual(['c', 'd']);
    // The last way applies only where the first one does, but not whenever.
    expect(
      divide(listSites({ d: [at(0), at(2, { under: ['/a'] })], c: [at(1)] })),
    ).toEqual(['c|d']);
  });

  it('are fixed for a reference and its target, which come by the same ways', () => {
    const come = (depths: number[]) => [
      at(0, { depths, under: ['/a'] }),
      at(1, { depths, under: ['/b'] }),
    ];
    expect(divide(listSites({ d: come([1]), r: come([0]) }))).toEqual(['rd']);
    // With one condition the other way round nothing tells which of the two comes last.
    const turned = [at(0, { under: ['/b'] }), at(1, { under: ['/a'] })];
    expect(divide(listSites({ d: come([1]), r: turned }))).toEqual(['|dr']);
  });

  it('are fixed for a field and the same one in a piece of the definition, which adds its condition to every way', () => {
    const [field, piece] = [0, 1].map((index) =>
      ['/a', '/b'].map((name, way) => ({
        rank: [1, way, index],
        under: index ? [name, '/piece'] : [name],
      })),
    );
    expect(divide(listSites({ f: field, p: piece }))).toEqual(['f', 'p']);
    // Where one way lacks the condition of the piece, the last way of the piece can be another one than that of the field.
    const [first, last] = piece;
    const free = { ...last, under: ['/b', '/other'] };
    expect(divide(listSites({ f: field, p: [first, free] }))).toEqual(['|fp']);
  });

  it('are fixed for two that stand in one order whenever both apply, though one alone can stand elsewhere', () => {
    // Wherever `c` applies, the last way of `d` does as well.
    const [t, u] = [['/t'], ['/t', '/u']];
    expect(
      divide(
        listSites({
          d: [at(0), at(2, { under: t })],
          c: [at(1, { under: u })],
        }),
      ),
    ).toEqual(['c', 'd']);
    // `e` applies without that way too.
    expect(
      divide(
        listSites({
          d: [at(0), at(2, { under: t })],
          c: [at(1, { under: u })],
          e: [at(1, { depths: [1] })],
        }),
      ),
    ).toEqual(['ce|d']);
  });

  it('are fixed for a declaration and the second one that stands for it', () => {
    const [d] = listSites({ d: [at(0), at(1, { under: ['/a'] })] });
    const twice = {
      address: 'd again',
      ways: d.ways,
      standsFirst: true as const,
    };
    expect(
      divide([d, { ...twice, stands: listStands(twice, undefined) }]),
    ).toEqual(['d again', 'd']);
  });

  it('let the second one stand at every way that another one can follow, also one that never counts', () => {
    // While only the second and the third way apply, the second one is the first of two.
    const [d] = listSites({
      d: [at(0, { under: ['/a'] }), at(1), at(2, { under: ['/b'] })],
    });
    const twice = listStands({ ways: d.ways, standsFirst: true }, undefined);
    expect(twice.map((stand) => d.ways.indexOf(stand))).toEqual([0, 1]);
    // The last one is never the first of two, and without conditions the first one always is.
    const [free] = listSites({ d: [at(0), at(1, { under: ['/a'] }), at(2)] });
    const first = listStands({ ways: free.ways, standsFirst: true }, undefined);
    expect(first.map((stand) => free.ways.indexOf(stand))).toEqual([0]);
  });

  it('follow the ranks at the place, whatever order the edge lists the declarations in', () => {
    // A template that several places share lists them as the first place does. Settings leave the place of a property out.
    const [d, c, b] = ['d', 'c', 'b'].map((address, index) => {
      const ways = [
        way({
          rank: [
            [0, 2],
            [0, 0, 1, 0],
            [0, 0, 1, 1],
          ][index],
          depths: [0, 0],
        }),
      ];
      return { address, ways, stands: ways };
    });
    // `d` is written last and gives its settings first, so it is apart from neither of the others.
    expect(divide([d, c, b])).toEqual(['cbd']);
  });

  it('keep declarations together whose order the enclosing template leaves open', () => {
    const above: TemplateOrder = {
      groups: [0, 0, 1],
      isFixed: [true, false, true],
      compiled: [0, 1, 2].map((index) => ({
        rank: [1, index],
        depths: [0, 0],
      })),
      questions: new Map(),
    };
    const sites = listSites(
      {
        a: [at(0, { root: 0 })],
        b: [at(1, { root: 1 })],
        c: [at(2, { root: 2 })],
      },
      above,
    );
    expect(divide(sites, above)).toEqual(['a|b', 'c']);
  });

  it('cost a few comparisons for each way', () => {
    const relate = vi.spyOn(ways, 'relateWays');
    const count = (size: number) => {
      const sites = listSites(
        Object.fromEntries(
          Array.from({ length: size }, (_, index) => [
            `d${index}`,
            [at(index), at(size + index, { under: ['/' + index] })],
          ]),
        ),
      );
      relate.mockClear();
      groupSites(sites, undefined);
      return relate.mock.calls.length;
    };
    const [few, many] = [count(200), count(400)];
    relate.mockRestore();
    expect(few).toBeGreaterThan(200);
    expect(many / few).toBeLessThan(2.1);
  });
});

it('relates fixed declarations that stand beside each other, and no two in one order', () => {
  const sites = listSites({
    a: [at(0)],
    r: [at(1)],
    t: [at(1, { depths: [1] })],
    z: [at(2)],
  });
  expect(
    relateSites(sites).map(({ left, right, relation }) => [
      left.address + right.address,
      relation.referenceOrder,
    ]),
  ).toEqual([['rt', 1]]);
});
