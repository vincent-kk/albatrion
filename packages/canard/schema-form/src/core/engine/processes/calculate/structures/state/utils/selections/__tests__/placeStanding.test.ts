import { expect, it, vi } from 'vitest';

import type { Standing } from '../../../../../../../foundations/utils/ranks/standing';
import type { PlaceOrder } from '../../../../graph/types/relation';
import { compareWays } from '../compareWays';
import { createStandingSelector } from '../createStandingSelector';
import { placeStanding } from '../placeStanding';

/** A declaration that extends the root declaration `root` at a rank. */
const below = (
  root: number,
  rank: number[] = [],
  depths = [0],
  position = 0,
) => ({
  root,
  rank,
  depths,
  position,
});
const at = (rank: number[], depths = [0, 0]): Standing => ({ rank, depths });
const never = () => undefined;

it('puts the group in front, and joins the references at the level where the root declaration ends', () => {
  const order: PlaceOrder = {
    groups: [0, 1],
    compiled: [at([1, 0]), at([1, 2], [0, 3])],
    read: new Map(),
  };
  expect(placeStanding(below(1, [3, 4], [2, 5]), order, never)).toEqual({
    rank: [2, 0, 1, 2, 3, 4],
    depths: [0, 0, 5, 5],
  });
  // One that extends none stands before all others.
  expect(placeStanding(below(-1, [3, 4], [0, 1]), order, never)).toEqual({
    rank: [0, 0, 3, 4],
    depths: [0, 0, 1],
  });
});

it('compares by the groups, then by where the place says the root declarations stand, then by what lies below', () => {
  const order: PlaceOrder = {
    groups: [0, 1, 1],
    compiled: [at([1, 9]), at([1, 0]), at([1, 1])],
    read: new Map([
      [1, 7],
      [2, 8],
    ]),
  };
  const standings = new Map([
    [7, at([1, 2])],
    [8, at([1, 1])],
  ]);
  const read = vi.fn((id: number) => standings.get(id));
  const compare = (
    one: number,
    other: number,
    reader: typeof read | typeof never = read,
  ) =>
    Math.sign(
      compareWays(below(one, [1, 0]), below(other, [1, 5]), order, reader),
    );
  expect(compare(0, 2)).toBe(-1);
  expect(compare(1, 2)).toBe(1);
  expect(compare(1, 1)).toBe(-1);
  // Where they were compiled counts while nothing is decided.
  expect(compare(1, 2, never)).toBe(-1);
});

it('gives a setting to the nearer one of a reference and its target, and to the one written later where nothing else tells', () => {
  const order: PlaceOrder = {
    groups: [0],
    compiled: [at([], [0])],
    read: new Map(),
  };
  const compare = (
    one: ReturnType<typeof below>,
    other: ReturnType<typeof below>,
  ) => Math.sign(compareWays(one, other, order, never));
  expect(compare(below(0, [], [0]), below(0, [], [1]))).toBe(1);
  // The place of a property among its siblings is left out before the references count.
  expect(compare(below(0, [0, 4], [0, 0]), below(0, [0, 7], [1, 0]))).toBe(1);
  expect(
    compare(below(0, [0, 4], [0, 0], 1), below(0, [0, 7], [0, 0], 0)),
  ).toBe(-1);
  expect(
    compare(below(0, [0, 4], [0, 0], 1), below(0, [0, 4], [0, 0], 0)),
  ).toBe(1);
});

it('gives the standing of the last way that applies as one object for one way below one standing around', () => {
  const order: PlaceOrder = {
    groups: [0, 0],
    compiled: [at([1, 0]), at([1, 1])],
    read: new Map([
      [0, 7],
      [1, 8],
    ]),
  };
  const ways = [below(0, [1, 0], [0, 0]), below(1, [1, 0], [0, 0], 1)].map(
    (standing) => ({ standing }),
  );
  const select = createStandingSelector({ ways, order, hasSeveralRoots: true });
  const [here, there] = [at([1, 2]), at([1, 1])];
  const read = (id: number) => (id === 7 ? here : there);
  const both = select(() => true, read);
  // The first root declaration stands behind the second one at this place.
  expect(both).toEqual({ rank: [1, 0, 1, 2, 1, 0], depths: [0, 0, 0, 0] });
  expect(select((way) => way === 0, read)).toBe(both);
  const last = select((way) => way === 1, read);
  expect(last).toEqual({ rank: [1, 0, 1, 1, 1, 0], depths: [0, 0, 0, 0] });
  // Where none applies the last way of the list counts.
  expect(select(() => false, read)).toBe(last);
  // Below one root declaration nothing has to tell where that one stands.
  const [first] = ways;
  const alone = createStandingSelector({
    ways: [first],
    order,
    hasSeveralRoots: false,
  });
  expect(alone(() => true, read)).toEqual({ rank: [1, 0], depths: [0, 0] });
  expect(
    alone(
      () => true,
      () => here,
    ),
  ).toBe(
    alone(
      () => true,
      () => there,
    ),
  );
});
