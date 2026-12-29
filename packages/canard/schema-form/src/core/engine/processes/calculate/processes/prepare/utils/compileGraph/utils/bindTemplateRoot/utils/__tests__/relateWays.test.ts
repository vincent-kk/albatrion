import { expect, it } from 'vitest';

import type { PlaceOrder } from '../../../../../../../../structures/graph/types/relation';
import { placeStanding } from '../../../../../../../../structures/state/utils/selections/placeStanding';
import type { RootWay } from '../../../../../../types/templatePlace';
import { relateWays } from '../relateWays';

type Below = readonly [rank: number[], depths: number[]];
/** Two ways below root declarations that stand apart, below one, and below a reference and its target. */
const ROOTS: Readonly<
  Record<string, readonly [PlaceOrder, readonly [number, number]]>
> = {
  apart: [
    {
      groups: [0, 1],
      compiled: [stand([1, 0], [0, 0]), stand([1, 1], [0, 0])],
      read: new Map(),
    },
    [0, 1],
  ],
  one: [{ groups: [0], compiled: [stand([], [0])], read: new Map() }, [0, 0]],
  chain: [
    {
      groups: [0, 0],
      compiled: [stand([1, 0], [0, 0]), stand([1, 0], [0, 1])],
      read: new Map(),
    },
    [0, 1],
  ],
};
function stand(rank: number[], depths: number[]) {
  return { rank, depths };
}
const relate = (roots: string, one: Below, other: Below) => {
  const [order, [left, right]] = ROOTS[roots];
  const way = (root: number, [rank, depths]: Below): RootWay => {
    const standing = { root, rank, depths, position: 0 };
    return {
      candidate: 0,
      contributions: [],
      conditions: [],
      conditionNames: [],
      standing,
      placed: placeStanding(standing, order, () => undefined),
      layoutPlace: 0,
    };
  };
  const [first, second] = [way(left, one), way(right, other)];
  const signs = (from: RootWay, to: RootWay) => {
    const { authoredOrder, settingOrder, referenceOrder, besideOrder } =
      relateWays(from, to);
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
])('relates two ways %s', (_, roots, one, other, expected) => {
  expect(relate(roots, one, other)).toEqual(expected);
});
