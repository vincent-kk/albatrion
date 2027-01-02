import { describe, expect, it, vi } from 'vitest';

import { placeStanding } from '../../../../../../../../../structures/state/utils/selections/placeStanding';
import type { CompileUnit } from '../../../../../../../types/compileUnit';
import type { RootSite } from '../../../../../../../types/templatePlace';
import * as relations from '../../relateSites';
import { groupSites } from '../groupSites';
import { relateFixed } from '../relateFixed';

/** What the enclosing template knows of the declarations around. */
type Around = Pick<CompileUnit, 'order' | 'headCount'>;
/** Where a declaration stands by its only way, or by its first and its last one. */
interface Site {
  readonly rank: readonly number[];
  readonly last?: readonly number[];
  readonly depths?: readonly number[];
  readonly root?: number;
}

const NOTHING_AROUND: Around = {
  order: { groups: [], compiledStandings: [], isFixed: [], isCounted: [] },
  headCount: 0,
};
const listSites = (
  sites: Readonly<Record<string, Site>>,
  { order }: Around = NOTHING_AROUND,
): RootSite[] =>
  Object.entries(sites).map(
    ([address, { rank, last = rank, depths = [0], root = -1 }], position) => {
      const standing = { root, rank, depths, position };
      const place = (own: readonly number[], end: 'first' | 'last') =>
        placeStanding(
          { ...standing, rank: own },
          { ...order, read: new Map() },
          () => undefined,
          end,
        );
      return {
        address,
        own: standing,
        standing,
        compiledStanding: {
          first: place(rank, 'first'),
          last: place(last, 'last'),
          isSeveral: last !== rank,
        },
        isCounted: false,
      };
    },
  );
const names = (sites: readonly RootSite[]) =>
  sites.map(({ address }) => address).join('');
const divide = (sites: readonly RootSite[], around = NOTHING_AROUND) =>
  groupSites(sites, around).map(
    ({ fixedSites, changingSites }) =>
      names(fixedSites) + (changingSites.length ? '|' + names(changingSites) : ''),
  );

describe('the groups of the root declarations of a template', () => {
  it('hold one declaration each where all stand in one order', () => {
    expect(
      divide(listSites({ a: { rank: [1, 0] }, b: { rank: [1, 1] }, c: { rank: [1, 2] } })),
    ).toEqual(['a', 'b', 'c']);
  });

  it('hold what the first and the last way of one reach over', () => {
    expect(
      divide(
        listSites({
          x: { rank: [1, 0] },
          d: { rank: [1, 1], last: [1, 4] },
          c: { rank: [1, 2] },
          e: { rank: [1, 3] },
          y: { rank: [1, 5] },
        }),
      ),
    ).toEqual(['x', 'dce', 'y']);
  });

  it('follow the ranks at the place, whatever order the edge lists the declarations in', () => {
    const sites = listSites({
      d: { rank: [0, 2], depths: [0, 0] },
      c: { rank: [0, 0, 1, 0], depths: [0, 0] },
      b: { rank: [0, 0, 1, 1], depths: [0, 0] },
    });
    // `d` is written last and gives its settings first, so it is apart from neither of the others.
    expect(divide(sites)).toEqual(['cbd']);
  });

  it('keep declarations together whose order the enclosing template leaves open', () => {
    const around = (isFixed: boolean): Around => ({
      order: {
        groups: [0, 0, 1],
        isFixed: [true, isFixed, true],
        isCounted: [false, false, false],
        compiledStandings: [0, 1, 2].map((index) => {
          const standing = { rank: [1, index], depths: [0, 0] };
          return { first: standing, last: standing, isSeveral: false };
        }),
      },
      headCount: 3,
    });
    const own = {
      a: { rank: [1, 0], root: 0 },
      b: { rank: [1, 1], root: 1 },
      c: { rank: [1, 2], root: 2 },
    };
    expect(divide(listSites(own, around(false)), around(false))).toEqual(['a|b', 'c']);
    expect(divide(listSites(own, around(true)), around(true))).toEqual(['a', 'b', 'c']);
  });

  it('hold everything beside a declaration below the root that conditions move', () => {
    const standing = { rank: [1, 0], depths: [0, 0] };
    const around: Around = {
      order: {
        groups: [-1],
        isFixed: [false],
        isCounted: [false],
        compiledStandings: [{ first: standing, last: standing, isSeveral: true }],
      },
      headCount: 0,
    };
    const sites = listSites({ a: { rank: [1, 0], root: 0 }, b: { rank: [1, 1] } }, around);
    expect(divide(sites, around)).toEqual(['|ab']);
  });

  it('cost a few comparisons for each declaration', () => {
    const relate = vi.spyOn(relations, 'relateSites');
    const count = (size: number) => {
      const sites = listSites(
        Object.fromEntries(
          Array.from({ length: size }, (_, index) => [
            `d${index}`,
            { rank: [1, index], last: [1, size + index] },
          ]),
        ),
      );
      relate.mockClear();
      groupSites(sites, NOTHING_AROUND);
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
    a: { rank: [1, 0] },
    r: { rank: [1, 1] },
    t: { rank: [1, 1], depths: [1] },
    z: { rank: [1, 2] },
  });
  expect(
    relateFixed(sites).map(({ left, right, relation }) => [
      left.address + right.address,
      relation.referenceOrder,
    ]),
  ).toEqual([['rt', 1]]);
});
