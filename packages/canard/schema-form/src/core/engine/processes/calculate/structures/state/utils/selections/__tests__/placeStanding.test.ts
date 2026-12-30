import { expect, it } from 'vitest';

import type { Standing } from '../../../../../../../foundations/utils/ranks/standing';
import type { PlaceOrder, PlacedStanding } from '../../../../graph/types/relation';
import { compareSettings } from '../../../../graph/utils/ranks/compareSettings';
import { createStandingSelector } from '../createStandingSelector';
import { placeStanding } from '../placeStanding';

/** A declaration that extends the root declaration `root` at a rank. */
const below = (root: number, rank: number[] = [], depths = [0]) => ({
  root,
  rank,
  depths,
  position: 0,
});
const at = (rank: number[], depths = [0, 0]): Standing => ({ rank, depths });
const placedAt = (first: Standing, last = first): PlacedStanding => ({
  first,
  last,
  isSeveral: first !== last,
});
const never = () => undefined;

it('puts the group in front, and joins the references at the level where the root declaration ends', () => {
  const order: PlaceOrder = {
    groups: [0, 1],
    compiled: [placedAt(at([1, 0])), placedAt(at([1, 2], [0, 3]), at([1, 5]))],
    read: new Map(),
  };
  const standing = below(1, [3, 4], [2, 5]);
  expect(placeStanding(standing, order, never, 'first')).toEqual({
    rank: [2, 0, 1, 2, 3, 4],
    depths: [0, 0, 5, 5],
  });
  expect(placeStanding(standing, order, never, 'last')).toEqual({
    rank: [2, 0, 1, 5, 3, 4],
    depths: [0, 0, 2, 5],
  });
  // One that extends none stands before all others.
  expect(placeStanding(below(-1, [3, 4], [0, 1]), order, never, 'first')).toEqual({
    rank: [0, 0, 3, 4],
    depths: [0, 0, 1],
  });
});

it('compares by the groups, then by where the place says the root declarations stand, then by what lies below', () => {
  const order: PlaceOrder = {
    groups: [0, 1, 1],
    compiled: [at([1, 9]), at([1, 0]), at([1, 1])].map((each) => placedAt(each)),
    read: new Map([
      [1, 7],
      [2, 8],
    ]),
  };
  const standings = new Map([
    [7, placedAt(at([1, 2]))],
    [8, placedAt(at([1, 1]))],
  ]);
  const compare = (
    one: number,
    other: number,
    read: (id: number) => PlacedStanding | undefined = (id) => standings.get(id),
  ) =>
    Math.sign(
      compareSettings(
        placeStanding(below(one, [1, 0]), order, read, 'last'),
        placeStanding(below(other, [1, 5]), order, read, 'last'),
      ),
    );
  expect(compare(0, 2)).toBe(-1);
  expect(compare(1, 2)).toBe(1);
  expect(compare(1, 1)).toBe(-1);
  // Where they were compiled counts while nothing is decided.
  expect(compare(1, 2, never)).toBe(-1);
});

it('keeps the compiled rank of a declaration whose place only tells how many ways are open', () => {
  const [compiled, there] = [placedAt(at([1, 0])), placedAt(at([1, 7]), at([1, 9]))];
  const order: PlaceOrder = {
    groups: [0, 0],
    compiled: [compiled, placedAt(at([1, 1]))],
    read: new Map([[0, 7]]),
    counted: new Set([0]),
  };
  const read = () => there;
  expect(placeStanding(below(0), order, read, 'last').rank).toEqual([1, 0, 1, 0]);
  const { last, isSeveral } = createStandingSelector(below(0), order)(read);
  expect([last.rank, isSeveral]).toEqual([[1, 0, 1, 0], true]);
});

it('gives one object for each standing of the declaration around', () => {
  const order: PlaceOrder = {
    groups: [0, 0],
    compiled: [placedAt(at([1, 0])), placedAt(at([1, 1]))],
    read: new Map([
      [0, 7],
      [1, 8],
    ]),
  };
  const [here, there] = [placedAt(at([1, 2]), at([1, 4])), placedAt(at([1, 3]))];
  const select = createStandingSelector(below(0, [1, 0], [0, 0]), order);
  const first = select(() => here);
  expect(first).toEqual({
    first: { rank: [1, 0, 1, 2, 1, 0], depths: [0, 0, 0, 0] },
    last: { rank: [1, 0, 1, 4, 1, 0], depths: [0, 0, 0, 0] },
    isSeveral: true,
  });
  expect(select(() => there).isSeveral).toBe(false);
  expect(select(() => here)).toBe(first);
});
