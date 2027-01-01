import { expect, it } from 'vitest';

import type { Standing } from '../../../../../../../foundations/utils/ranks/standing';
import type { PlaceOrder, PlacedStanding } from '../../../../graph/types/relation';
import { compareSettings } from '../../../../graph/utils/ranks/compareSettings';
import { createStandingSelector } from '../createStandingSelector';
import { createSurroundingsReader } from '../createSurroundingsReader';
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
    compiledStandings: [placedAt(at([1, 0])), placedAt(at([1, 2], [0, 3]), at([1, 5]))],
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
    compiledStandings: [at([1, 9]), at([1, 0]), at([1, 1])].map((each) => placedAt(each)),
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
    compiledStandings: [compiled, placedAt(at([1, 1]))],
    read: new Map([[0, 7]]),
    countedIndexes: new Set([0]),
  };
  const read = () => there;
  expect(placeStanding(below(0), order, read, 'last').rank).toEqual([1, 0, 1, 0]);
  const surroundings = createSurroundingsReader([0, 1], order, { count: 0 })(read);
  const [first, second] = [0, 1].map((root) => createStandingSelector(below(root))(surroundings));
  // Where the place says it stands would put it behind the other one.
  expect(compareSettings(first.last, second.last)).toBeLessThan(0);
  expect([first.isSeveral, second.isSeveral]).toEqual([true, false]);
});

it('tells how declarations stand to each other, in one object while that is the same, however long their ranks are', () => {
  const order: PlaceOrder = {
    groups: [0, 0],
    compiledStandings: [placedAt(at([1, 0])), placedAt(at([1, 1]))],
    read: new Map([
      [0, 7],
      [1, 8],
    ]),
  };
  const read = createSurroundingsReader([0, 1], order, { count: 0 });
  const [select, other] = [0, 1].map((root) => createStandingSelector(below(root, [1, 0], [0, 0])));
  /** The two declarations below the same steps, as a level of a recursion finds them. */
  const readBelow = (steps: number, one: number, two: number) => {
    const [left, right] = [one, two].map((index) =>
      placedAt(at([...new Array<number>(2 * steps).fill(1), 1, index], new Array<number>(steps + 2).fill(0))),
    );
    return read((occurrence) => (occurrence === 7 ? left : right));
  };
  const near = readBelow(1, 2, 3);
  expect(compareSettings(select(near).last, other(near).last)).toBeLessThan(0);
  expect(readBelow(300, 4, 9)).toBe(near);
  expect(select(readBelow(300, 4, 9))).toBe(select(near));
  const turned = readBelow(300, 9, 4);
  expect(compareSettings(select(turned).last, other(turned).last)).toBeGreaterThan(0);
});

it('gives one object for a declaration that stands the same while others of its group change places', () => {
  const order: PlaceOrder = {
    groups: [0, 0, 0],
    compiledStandings: [0, 1, 2].map((index) => placedAt(at([1, index]))),
    read: new Map([0, 1, 2].map((root) => [root, root + 7])),
  };
  const read = createSurroundingsReader([0, 1, 2], order, { count: 0 });
  const readAt = (...indexes: readonly number[]) => {
    const places = indexes.map((index) => placedAt(at([1, index])));
    return read((occurrence) => places[occurrence - 7]);
  };
  const [stays, moves] = [0, 1].map((root) => createStandingSelector(below(root, [1, 0], [0, 0])));
  const [near, turned] = [readAt(0, 1, 2), readAt(0, 2, 1)];
  expect(turned).not.toBe(near);
  expect(stays(turned)).toBe(stays(near));
  expect(moves(turned)).not.toEqual(moves(near));
});

it('gives one object for each that stands the same in a group of more declarations than the memo has room for', () => {
  const roots = Array.from({ length: 100 }, (_, root) => root);
  const order: PlaceOrder = {
    groups: roots.map(() => 0),
    compiledStandings: roots.map((index) => placedAt(at([1, index]))),
    read: new Map(roots.map((root) => [root, root])),
  };
  const inputs = { count: 0 };
  const read = createSurroundingsReader(roots, order, inputs);
  const readAt = (indexes: readonly number[]) => {
    const places = indexes.map((index) => placedAt(at([1, index])));
    return read((occurrence) => places[occurrence]);
  };
  const near = readAt(roots);
  // Inputs that leave the group alone make its standings old.
  inputs.count += 10;
  const turned = readAt([...roots.slice(0, 98), 99, 98]);
  expect(roots.filter((root) => turned.get(root) !== near.get(root))).toEqual([98, 99]);
});
