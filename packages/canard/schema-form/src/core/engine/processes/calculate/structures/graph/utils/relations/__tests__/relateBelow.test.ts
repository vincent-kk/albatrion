import { expect, it } from 'vitest';

import { compareSettings } from '../compareSettings';
import { listRelations } from '../listRelations';
import { relateBelow } from '../relateBelow';
import { reverseRelation } from '../reverseRelation';

/** Where a declaration stands below the one it extends, by rank and by the references followed at each level. */
const stand = (rank: number[], depths: number[], position = 0) => ({
  rank,
  depths,
  position,
});
const relation = (
  authoredOrder: number,
  settingOrder: number,
  referenceOrder = 0,
  besideOrder = 0,
) => ({ authoredOrder, settingOrder, referenceOrder, besideOrder });
const before = relation(-1, -1);
const beside = relation(0, 0);
/** A reference and its target: the reference gives the settings. */
const nearer = relation(0, 0, 1);

it.each([
  [
    'the declarations they extend first',
    before,
    stand([1, 5], [0, 0]),
    stand([1, 0], [0, 0]),
    before,
  ],
  [
    'by rank below two that stand beside each other, before the references count',
    nearer,
    stand([], [0]),
    stand([1, 0], [0, 0]),
    before,
  ],
  [
    'by the references to the outer level before those to the inner one, and by the list for the authored order',
    beside,
    stand([0, 0], [1, 0], 1),
    stand([0, 0], [0, 1], 0),
    relation(0, 0, -1, 1),
  ],
  [
    'as a reference and its target below them, whose pieces are still to tell',
    beside,
    stand([0, 0], [0, 0]),
    stand([0, 0], [0, 1]),
    nearer,
  ],
  [
    'with a field of the target behind the one beside the reference',
    nearer,
    stand([0, 0], [0, 0]),
    stand([0, 0], [0, 0]),
    relation(0, 0, 1, -1),
  ],
  [
    'with a piece beside the reference behind the one of the target',
    nearer,
    stand([1, 0], [0]),
    stand([1, 0], [0]),
    relation(0, 0, 1, 1),
  ],
  [
    'by name in the authored order alone, when both write the property at another place',
    nearer,
    stand([0, 0], [0, 0]),
    stand([0, 1], [0, 0]),
    relation(-1, 0, 1),
  ],
  [
    'by what a piece writes below properties at different places',
    beside,
    stand([0, 0, 1, 1], [0, 0, 0]),
    stand([0, 1, 1, 0], [0, 0, 0]),
    relation(-1, 1),
  ],
])('relates two declarations %s', (_, above, one, other, expected) => {
  expect(relateBelow(above, one, other)).toEqual(expected);
  expect(relateBelow(reverseRelation(above), other, one)).toEqual(
    reverseRelation(expected),
  );
});

it('gives a setting to the later one, then to the one with fewer references, then to the one written later', () => {
  expect(compareSettings(relation(1, -1))).toBe(-1);
  expect(compareSettings(relation(-1, 0, 1))).toBe(1);
  expect(compareSettings(relation(-1, 0))).toBe(-1);
});

it('puts two root declarations that no pair names in their order, and turns a pair that is asked the other way round', () => {
  const pairs = [
    { left: 0, right: 2, relations: [{ relation: before }, { relation: nearer }] },
  ];
  const list = (one: number, other: number) =>
    listRelations(pairs, one, other).map((each) => each.relation);
  expect(list(0, 1)).toEqual([before]);
  expect(list(2, 1)).toEqual([reverseRelation(before)]);
  expect(list(1, 1)).toEqual([beside]);
  expect(list(2, 0)).toEqual([before, nearer].map(reverseRelation));
});
