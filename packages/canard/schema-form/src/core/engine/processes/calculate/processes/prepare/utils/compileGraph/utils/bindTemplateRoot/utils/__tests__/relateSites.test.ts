import { expect, it } from 'vitest';

import type { PlaceOrder } from '../../../../../../../../structures/graph/types/relation';
import { placeStanding } from '../../../../../../../../structures/state/utils/selections/placeStanding';
import { relateSites } from '../relateSites';

type Below = readonly [rank: number[], depths: number[]];
/** Two declarations below root declarations that stand apart, below one, and below a reference and its target. */
const ROOTS: Readonly<
  Record<string, readonly [PlaceOrder, readonly [number, number]]>
> = {
  apart: [
    {
      groups: [0, 1],
      compiledStandings: [stand([1, 0], [0, 0]), stand([1, 1], [0, 0])],
      read: new Map(),
    },
    [0, 1],
  ],
  one: [{ groups: [0], compiledStandings: [stand([], [0])], read: new Map() }, [0, 0]],
  chain: [
    {
      groups: [0, 0],
      compiledStandings: [stand([1, 0], [0, 0]), stand([1, 0], [0, 1])],
      read: new Map(),
    },
    [0, 1],
  ],
};
function stand(rank: number[], depths: number[]) {
  const standing = { rank, depths };
  return { first: standing, last: standing, isSeveral: false };
}
const relate = (roots: string, one: Below, other: Below) => {
  const [order, [left, right]] = ROOTS[roots];
  const place = (root: number, [rank, depths]: Below) => {
    const standing = { root, rank, depths, position: 0 };
    const [first, last] = (['first', 'last'] as const).map((end) =>
      placeStanding(standing, order, () => undefined, end),
    );
    return { compiledStanding: { first, last, isSeveral: false } };
  };
  const [first, second] = [place(left, one), place(right, other)];
  const signs = (from: typeof first, to: typeof first) => {
    const { authoredOrder, settingOrder, referenceOrder, besideOrder } =
      relateSites(from, to);
    return [authoredOrder, settingOrder, referenceOrder, besideOrder];
  };
  expect(signs(second, first)).toEqual(
    signs(first, second).map((sign) => 0 - sign),
  );
  return signs(first, second);
};

/** The orders of the first one to the second one: as written, of settings, by references, as met. */
it.each<[string, string, Below, Below, number[]]>([
  [
    'the declarations they extend first',
    'apart',
    [
      [1, 5],
      [0, 0],
    ],
    [
      [1, 0],
      [0, 0],
    ],
    [-1, -1, 0, 0],
  ],
  [
    'by rank below a reference and its target, before the references count',
    'chain',
    [[], [0]],
    [
      [1, 0],
      [0, 0],
    ],
    [-1, -1, 0, 0],
  ],
  [
    'by the references to the outer level before those to the inner one',
    'one',
    [
      [1, 0],
      [1, 0],
    ],
    [
      [1, 0],
      [0, 1],
    ],
    [0, 0, -1, -1],
  ],
  [
    'as a reference and its target below them, whose pieces are still to tell',
    'one',
    [
      [0, 0],
      [0, 0],
    ],
    [
      [0, 0],
      [0, 1],
    ],
    [0, 0, 1, 0],
  ],
  [
    'with a field of the target behind the one beside the reference',
    'chain',
    [
      [0, 0],
      [0, 0],
    ],
    [
      [0, 0],
      [0, 0],
    ],
    [0, 0, 1, -1],
  ],
  [
    'with a piece beside the reference behind the one of the target',
    'chain',
    [
      [1, 0],
      [0, 0],
    ],
    [
      [1, 0],
      [0, 0],
    ],
    [0, 0, 1, 1],
  ],
  [
    'by name as they are written alone, when both write the property at another place',
    'chain',
    [
      [0, 0],
      [0, 0],
    ],
    [
      [0, 1],
      [0, 0],
    ],
    [-1, 0, 1, 0],
  ],
  [
    'by what a piece writes below properties at different places',
    'one',
    [
      [0, 0, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 1, 0],
      [0, 0, 0],
    ],
    [-1, 1, 0, 0],
  ],
])('relates two declarations %s', (_, roots, one, other, expected) => {
  expect(relate(roots, one, other)).toEqual(expected);
});
