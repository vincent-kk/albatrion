import { expect, it, vi } from 'vitest';

import type {
  PlaceOrder,
  PlacedStanding,
} from '../../../../graph/types/relation';
import { createStandingSelector } from '../createStandingSelector';
import { relateStandings } from '../relateStandings';

/** A declaration that extends the root declaration `root` at a rank. */
const below = (root: number, rank: number[] = [], position = 0) => ({
  root,
  rank,
  depths: [0],
  position,
});
const placed = (
  rank: number[],
  more: Partial<PlacedStanding> = {},
): PlacedStanding => ({ ...below(-1, rank), group: -1, ...more });
const signs = (...of: Parameters<typeof relateStandings>) => {
  const { authoredOrder, settingOrder } = relateStandings(...of);
  return [authoredOrder, settingOrder];
};

it('puts declarations of different groups in the order of the groups and reads no standing for it', () => {
  const read = vi.fn();
  const order: PlaceOrder = {
    groups: [0, 1, 1],
    compiled: [placed([1, 9]), placed([1, 0]), placed([1, 1])],
    read: new Map([
      [1, 7],
      [2, 8],
    ]),
  };
  expect(signs(below(0), below(2), order, read)).toEqual([-1, -1]);
  expect(signs(below(2), below(0), order, read)).toEqual([1, 1]);
  expect(signs(below(1, [0, 1]), below(1, [0, 0]), order, read)).toEqual([
    1, 0,
  ]);
  expect(read).not.toHaveBeenCalled();
});

it('puts declarations of one group where the place says, and where they were compiled while it says nothing', () => {
  const order: PlaceOrder = {
    groups: [0, 0],
    compiled: [placed([1, 0]), placed([1, 1])],
    read: new Map([
      [0, 7],
      [1, 8],
    ]),
  };
  const standings = new Map([
    [7, placed([1, 2])],
    [8, placed([1, 1])],
  ]);
  expect(signs(below(0), below(1), order, () => undefined)).toEqual([-1, -1]);
  expect(signs(below(0), below(1), order, (id) => standings.get(id))).toEqual([
    1, 1,
  ]);
});

it('compares the declarations around first, where those of a group extend several ones', () => {
  // Two root declarations of the template around, by the rank at which each one stands there.
  const [first, last] = [placed([1, 0]), placed([1, 1])];
  const extend = (above: PlacedStanding, rank: number[]) =>
    placed(rank, { root: above === first ? 0 : 1, group: 0, above });
  const relate = (one: PlacedStanding, other: PlacedStanding) =>
    signs(
      below(0),
      below(1),
      { groups: [0, 0], compiled: [one, other], read: new Map() },
      () => undefined,
    );
  expect(relate(extend(first, [1, 5]), extend(last, [1, 0]))).toEqual([-1, -1]);
  expect(relate(extend(last, [1, 0]), extend(first, [1, 5]))).toEqual([1, 1]);
  expect(relate(extend(first, [1, 5]), extend(first, [1, 0]))).toEqual([1, 1]);
});

it('gives the standing of the last way that applies as one object for one way below one standing around', () => {
  const order: PlaceOrder = {
    groups: [0, 0],
    compiled: [placed([1, 0]), placed([1, 1])],
    read: new Map([
      [0, 7],
      [1, 8],
    ]),
  };
  const ways = [below(0, [1, 0]), below(1, [1, 0], 1)].map((standing) => ({
    standing,
  }));
  const select = createStandingSelector({ ways, order, hasSeveralRoots: true });
  const [here, there] = [placed([1, 2]), placed([1, 1])];
  const read = (id: number) => (id === 7 ? here : there);
  const both = select(() => true, read);
  // The first root declaration stands behind the second one at this place.
  expect(both).toMatchObject({ root: 0, group: 0, above: here });
  expect(select((way) => way === 0, read)).toBe(both);
  expect(select((way) => way === 1, read)).toMatchObject({
    root: 1,
    above: there,
  });
  // Where none applies the last way of the list counts.
  expect(select(() => false, read)).toMatchObject({ root: 1 });
});
