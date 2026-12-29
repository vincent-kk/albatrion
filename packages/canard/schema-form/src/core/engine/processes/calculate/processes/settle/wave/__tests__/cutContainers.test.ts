import { describe, it } from 'vitest';

import { type JointCase, playJointForm } from './fixtures/playJointForm';
import {
  active,
  list,
  number,
  object,
  piece,
} from './fixtures/schemaPieces';

const shown = active('/on === 1');
const late = { ...number, ...active('/k === 2') };
/** An object whose field `h` stays hidden until `k` is 2. */
const keeping = object({ a: number, h: late });
/** Rows that show unless `k` is 1. */
const rows = list({ ...number, ...active('/k !== 1') });
/** `c` is a number until `on` is 1, and then the list. */
const turningTo = (list: object) => ({
  allOf: [
    { ...shown, properties: { c: list } },
    { ...active('/on !== 1'), properties: { c: number } },
  ],
});

/** Every output is the answer of the Lean model. */
describe('a place that does not show, in a container that goes on, keeps its own', () => {
  it.each<JointCase>([
    [
      'the rows of a list that appears and is given',
      { c: { ...list(list(number)), ...shown } },
      { on: 0, c: [[1]] },
      { s: { '/c': [[7]] } },
      [[{ s: 1, on: 1 }, { on: 1, c: [[1]] }]],
    ],
    [
      'the hidden rows inside a row of it',
      { k: number, c: { ...list(rows), ...shown } },
      { on: 0, k: 1, c: [[1]] },
      { s: { '/c': [[7]] } },
      [
        [{ s: 1, on: 1 }, { on: 1, k: 1, c: [[undefined]] }],
        [{ k: 0 }, { on: 1, k: 0, c: [[1]] }],
      ],
    ],
    [
      'the hidden field of an object that appears where the object around it was cleared and given',
      { k: number, b: object({ o: { ...keeping, ...shown } }) },
      { on: 0, b: { o: { a: 1, h: 2 } } },
      { t: { '/b': undefined }, s: { '/b': { o: { a: 7, h: 8 } } } },
      [
        [{ t: 1, s: 1, on: 1 }, { on: 1, b: { o: { a: 1 } } }],
        [{ k: 2 }, { on: 1, k: 2, b: { o: { a: 1, h: 2 } } }],
      ],
    ],
    [
      'the hidden field of an object that the same wave shows there',
      { k: number, b: object({ o: { ...keeping, ...shown } }) },
      { on: 0, b: { o: { a: 1, h: 2 } } },
      {
        t: { '/on': 1, '/b': undefined },
        s: { '/b': { o: { a: 7, h: 8 } } },
      },
      [
        [{ t: 1, s: 1 }, { on: 1, b: { o: { a: 1 } } }],
        [{ k: 2 }, { on: 1, k: 2, b: { o: { a: 1, h: 2 } } }],
      ],
    ],
    [
      'the rows of a list that the same wave shows there',
      { k: number, b: object({ o: { ...list(keeping), ...shown } }) },
      { on: 0, b: { o: [{ a: 1, h: 2 }] } },
      {
        t: { '/on': 1, '/b': undefined },
        s: { '/b': { o: [{ a: 7, h: 8 }] } },
      },
      [
        [{ t: 1, s: 1 }, { on: 1, b: { o: [{ a: 1 }] } }],
        [{ k: 2 }, { on: 1, k: 2, b: { o: [{ a: 1, h: 2 }] } }],
      ],
    ],
  ])('%s', (...joint) => playJointForm(...joint));
});

describe('a place that does not show, below a list that a rule gives anew, has what the rule gave it', () => {
  it.each<JointCase>([
    [
      'the hidden field of an object that the same wave shows',
      { k: number, b: list(object({ o: { ...keeping, ...shown } })) },
      { on: 0, b: [{ o: { a: 1, h: 2 } }] },
      { s: { '/on': 1, '/b': [{ o: { a: 7, h: 8 } }] } },
      [
        [{ s: 1 }, { on: 1, b: [{ o: { a: 1 } }] }],
        [{ k: 2 }, { on: 1, k: 2, b: [{ o: { a: 1, h: 8 } }] }],
      ],
    ],
    [
      'the rows of a list that the same wave shows, which keeps its length',
      { b: list(object({ o: { ...list(number), ...shown } })) },
      { on: 0, b: [{ o: [1] }] },
      { s: { '/on': 1, '/b': [{ o: [7, 8] }] } },
      [[{ s: 1 }, { on: 1, b: [{ o: [7] }] }]],
    ],
    [
      'the row that nothing was given for',
      { b: list(object({ o: { ...list(number), ...shown } })) },
      { on: 0, b: [{ o: [1] }] },
      { s: { '/on': 1, '/b': [{ o: [] }] } },
      [[{ s: 1 }, { on: 1, b: [{ o: [undefined] }] }]],
    ],
    [
      'the hidden field of a row that appears a step after its list',
      { k: number, b: list({ ...list(keeping), ...shown }) },
      { on: 0, b: [[{ a: 1, h: 2 }]] },
      { s: { '/b': [[{ a: 7, h: 8 }]] } },
      [
        [{ s: 1, on: 1 }, { on: 1, b: [[{ a: 1 }]] }],
        [{ k: 2 }, { on: 1, k: 2, b: [[{ a: 1, h: 8 }]] }],
      ],
    ],
    [
      'the hidden field of a new row that starts from its default',
      { k: number, c: list({ ...keeping, default: {} }) },
      { on: 0 },
      { s: { '/c': [{ a: 7, h: 8 }] } },
      [
        [{ s: 1 }, { on: 0, c: [{ a: 7 }] }],
        [{ k: 2 }, { on: 0, k: 2, c: [{ a: 7, h: 8 }] }],
      ],
    ],
    [
      'a hidden row that was left from before the list had a value',
      { k: number },
      { on: 0, k: 1, c: [1] },
      { s: { '/c': [7] } },
      [
        [{ s: 1, on: 1 }, { on: 1, k: 1, c: [undefined] }],
        [{ k: 0 }, { on: 1, k: 0, c: [7] }],
      ],
      piece('/on === 1', { c: rows }),
    ],
    [
      'a hidden row inside a row that was left from then',
      { k: number },
      { on: 0, k: 1, c: [[1]] },
      { s: { '/c': [[7]] } },
      [
        [{ s: 1, on: 1 }, { on: 1, k: 1, c: [[undefined]] }],
        [{ k: 0 }, { on: 1, k: 0, c: [[7]] }],
      ],
      piece('/on === 1', { c: list(rows) }),
    ],
    [
      'the row of a list that appears in a protected row, given nothing',
      {},
      { on: 1, c: [{ a: 1, l: [2] }] },
      { s: { '/c': [] } },
      [
        [{ on: 0 }, { on: 0, c: [undefined] }],
        [{ s: 1, on: 1 }, { on: 1, c: [{ a: 1, l: [undefined] }] }],
      ],
      {
        allOf: [
          {
            ...shown,
            properties: {
              c: list(
                object(
                  { a: number },
                  piece('./a === 1', { l: list(number) }),
                ),
              ),
            },
          },
          { ...active('/on !== 1'), properties: { c: { type: 'array' } } },
        ],
      },
    ],
    [
      'a hidden row where the list showed a value of its own',
      { k: number },
      { on: 0, k: 1, c: [1] },
      { s: { '/c': [7] } },
      [
        [{ on: 1 }, { on: 1, k: 1, c: [1] }],
        [{ s: 1 }, { on: 1, k: 1, c: [undefined] }],
        [{ k: 0 }, { on: 1, k: 0, c: [7] }],
      ],
      turningTo(rows),
    ],
  ])('%s', (...joint) => playJointForm(...joint));
});

describe('a list that is cut hands out what it was given, also when the value it shows is the same', () => {
  it.each<JointCase>([
    [
      'to a row that appears',
      {},
      { on: 0, c: [1] },
      { s: { '/c': [1] } },
      [[{ s: 1, on: 1 }, { on: 1, c: [1] }]],
      turningTo(list(number)),
    ],
    [
      'to a row with a field that its own value shows',
      {},
      { on: 0, c: [{ a: 1, h: 4 }] },
      { s: { '/c': [{ a: 1, h: 4 }] } },
      [[{ s: 1, on: 1 }, { on: 1, c: [{ a: 1, h: 4 }] }]],
      turningTo(
        list(object({ a: number, h: { ...number, ...active('../a === 1') } })),
      ),
    ],
    [
      'to a row that stays hidden',
      { k: number },
      { on: 0, k: 1, c: [[1]] },
      { s: { '/c': [[1]] } },
      [
        [{ s: 1, on: 1 }, { on: 1, k: 1, c: [[undefined]] }],
        [{ k: 0 }, { on: 1, k: 0, c: [[1]] }],
      ],
      piece('/on === 1', { c: list(rows) }),
    ],
  ])('%s', (...joint) => playJointForm(...joint));
});

describe('a write inside a row that waits starts from what the field of the row holds', () => {
  const pairs = list(object({ a: number, b: number }));
  it.each<JointCase>([
    [
      'the original it kept, which is protected',
      { c: { ...pairs, ...shown } },
      { on: 0, c: [{ a: 1, b: 2 }] },
      { s: { '/c/0/a': 7, '/c/0/z': 8 } },
      [[{ s: 1, on: 1 }, { on: 1, c: [{ a: 1, b: 2, z: 8 }] }]],
    ],
    [
      'nothing where the list showed the value as its own',
      {},
      { on: 0, c: [{ a: 1, b: 2, z: 3 }] },
      { s: { '/c/0/a': 7 } },
      [[{ s: 1, on: 1 }, { on: 1, c: [{ a: 7 }] }]],
      turningTo(pairs),
    ],
    [
      'nothing there also for a write that clears',
      {},
      { on: 0, c: [{ a: 1, b: 2 }] },
      { s: { '/c/0/a': undefined } },
      [[{ s: 1, on: 1 }, { on: 1, c: [{}] }]],
      turningTo(pairs),
    ],
  ])('%s', (...joint) => playJointForm(...joint));
});

describe('a rule gives a list whose rows have defaults', () => {
  const three = { ...number, default: 3 };
  const lists = list(list(three));
  it.each<JointCase>([
    [
      'a row that appears together with the list takes its default first, a later one the proposal',
      {},
      { on: 0, c: [[1]] },
      { s: { '/c/0': [7, 8] } },
      [[{ s: 1, on: 1 }, { on: 1, c: [[3, 8]] }]],
      turningTo(lists),
    ],
    [
      'every row is later where the list around it was given too',
      {},
      { on: 0, c: [[1]] },
      { s: { '/c': [[7, 8]] } },
      [[{ s: 1, on: 1 }, { on: 1, c: [[7, 8]] }]],
      turningTo(lists),
    ],
    [
      'so do the fields of an object that appears together with it, and a hidden one has the proposal',
      { k: number },
      { on: 0, c: [[{ a: 1 }]] },
      { s: { '/c/0': [{ a: 7, h: 8, x: { a: 5, b: 6 } }] } },
      [
        [{ s: 1, on: 1 }, { on: 1, c: [[{ a: 3, x: { a: 3, b: 6 } }]] }],
        [{ k: 2 }, { on: 1, k: 2, c: [[{ a: 3, h: 8, x: { a: 3, b: 6 } }]] }],
      ],
      turningTo(
        list(
          list(
            object({ a: three, h: late, x: object({ a: three, b: number }) }),
          ),
        ),
      ),
    ],
  ])('%s', (...joint) => playJointForm(...joint));
});
