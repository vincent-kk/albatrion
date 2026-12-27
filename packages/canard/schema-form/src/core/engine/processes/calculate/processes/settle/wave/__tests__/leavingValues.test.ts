import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, applyInput, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const list = (items?: object) => ({ type: 'array', ...(items && { items }) });
const object = (properties: object, ...allOf: object[]) => ({
  type: 'object',
  properties,
  ...(allOf.length > 0 && { allOf }),
});
const fragment = (active: string, properties: object) => ({
  controls: { active },
  properties,
});
const shown = (active: string, field: object) => ({
  ...field,
  controls: { active },
});
/** `v` is a field only while `t` is 1. */
const record = object({ t: number }, fragment('./t === 1', { v: number }));
/** `v` is a field only while the form has `on` at 1. */
const following = object({}, fragment('/on === 1', { v: number }));
/** `q` leaves with `k`, through its own condition. */
const holder = object({ k: number, q: shown('../k === 1', list(record)) });

type Case = readonly [
  title: string,
  schema: object,
  initial: unknown,
  inputs: readonly Input[],
  last: unknown,
];

/** Every result is the answer of the Lean model. */
describe('a value written as its place goes away', () => {
  it.each<Case>([
    [
      'has no rows when an object received the list',
      object(
        { on: number },
        fragment('/on === 2', { c: object({ p: number }) }),
        fragment('/on === 3', { c: list(number) }),
      ),
      { on: 2, c: { p: 1 } },
      [{ overwrite: { c: [4] } }, { set: ['/on', 3] }],
      { on: 3, c: [undefined] },
    ],
    [
      'has no rows when a number received the list',
      object(
        { on: number },
        fragment('/on === 1', { c: number }),
        fragment('/on === 2', { c: list(number) }),
      ),
      { on: 1 },
      [{ overwrite: { c: [4] } }, { set: ['/on', 2] }],
      { on: 2, c: [undefined] },
    ],
    [
      'has no rows when a number received the list and a formula brings a list in the same input',
      object(
        { on: { ...number, controls: { derived: '../m + 1' } }, m: number },
        fragment('/on === 1', { d: list(number) }),
        fragment('/on === 2', { d: number }),
      ),
      { m: 1 },
      [{ overwrite: { m: 0, d: [3] } }],
      { on: 1, m: 0, d: [undefined] },
    ],
    [
      'gives the rows to a list that declared none',
      object(
        { on: number },
        fragment('/on !== 1', { s: list() }),
        fragment('/on === 2', { s: list(object({ x: number })) }),
      ),
      { on: 0, s: [] },
      [{ overwrite: { on: 1, s: [{ x: 1 }] } }, { set: ['/on', 2] }],
      { on: 2, s: [undefined] },
    ],
    [
      'keeps the name a fragment declared in the row before as a field',
      object({
        on: number,
        rows: shown(
          '/on === 1',
          list(object({}, fragment('./m === 1', { z: object({}) }))),
        ),
      }),
      { on: 1, rows: [{ m: 1 }] },
      [{ overwrite: { rows: [{ z: {} }] } }, { set: ['/on', 1] }],
      { on: 1, rows: [{}] },
    ],
    [
      'keeps the value of a fragment that applied in the row before, and none in a row it adds',
      object({ on: number }, fragment('/on === 1', { d: list(record) })),
      { on: 1, d: [{ t: 1 }] },
      [
        {
          merge: {
            on: 2,
            d: [
              { t: 1, v: 1 },
              { t: 1, v: 2 },
              { t: 2, v: 3 },
            ],
          },
        },
        { merge: { on: 1 } },
      ],
      { on: 1, d: [{ t: 1, v: 1 }, { t: 1 }, { t: 2, v: 3 }] },
    ],
    [
      'has the rows itself when an object received a list that declares none',
      object(
        { on: number },
        fragment('/on === 1', { p: object({ c: number }) }),
        fragment('/on === 2', { p: list() }),
      ),
      { on: 1, p: { c: 1 } },
      [{ merge: { on: 3, p: [{ v: 8 }] } }, { set: ['/on', 2] }],
      { on: 2, p: [{ v: 8 }] },
    ],
    [
      'keeps the value of a fragment when an object that was null leaves',
      object(
        { on: number },
        fragment('/on === 2', { p: { type: ['string', 'null'] } }),
        fragment('/on === 1', {
          p: {
            ...object({}, fragment('/on === 1', { w: number })),
            type: ['object', 'null'],
          },
        }),
      ),
      { on: 1, p: null },
      [{ merge: { on: 3, p: { w: 7 } } }, { set: ['/on', 1] }],
      { on: 1, p: { w: 7 } },
    ],
    [
      'keeps the value of a fragment when the list leaves an object the input overwrites',
      object({ c: holder }),
      { c: { k: 1, q: [{ t: 1, v: 5 }] } },
      [
        { overwrite: { c: { k: 0, q: [{ t: 1, v: 8, x: 2 }] } } },
        { set: ['/c/k', 1] },
      ],
      { c: { k: 1, q: [{ t: 1, v: 8, x: 2 }] } },
    ],
  ])('%s', (_title, schema, initial, inputs, last) => {
    const { outputs } = replayInputs(schema as AuthoredSchema, initial, inputs);
    expect(outputs.at(-1)).toEqual(last);
  });
});

/** Every result is the answer of the Lean model. */
describe('a value written to a place that stays', () => {
  it.each<Case>([
    [
      'has new rows while null alone is common to the list and a number',
      object(
        { on: number, p: { ...list(following), type: ['array', 'null'] } },
        fragment('/on === 2', { p: { type: ['number', 'null'] } }),
      ),
      { on: 1, p: [{}] },
      [{ merge: { on: 2, p: [{ v: 9 }] } }, { set: ['/on', 1] }],
      { on: 1, p: [{}] },
    ],
    [
      'gives the list the rows whose declaration alone leaves',
      object(
        { l: list() },
        fragment('/on !== 1', { l: list(object({ h: number })) }),
      ),
      {},
      [{ overwrite: { on: 1, l: [{ h: 5, x: 1 }] } }],
      { on: 1, l: [{ h: 5, x: 1 }] },
    ],
    [
      'has a new row around a list that leaves until a default brings it back',
      object({
        r: list(
          object({
            k: { ...number, default: 1 },
            l: shown(
              '../k === 1',
              list(object({}, fragment('/on !== 1', { l: list() }))),
            ),
          }),
        ),
      }),
      {},
      [
        { merge: { r: [{ l: [{}] }] } },
        { merge: { r: [{ l: [{ l: [{}] }] }] } },
      ],
      { r: [{ k: 1, l: [{}] }] },
    ],
  ])('%s', (_title, schema, initial, inputs, last) => {
    const { outputs } = replayInputs(schema as AuthoredSchema, initial, inputs);
    expect(outputs.at(-1)).toEqual(last);
  });
});

/** Every result is the answer of the Lean model. The input that starts a conflict reports it and settles all the same. */
describe.each([
  ['first', true],
  ['last', false],
])(
  'a list written as declarations without a common type begin to apply, the number %s',
  (_order, isNumberFirst) => {
    it.each([
      [
        'has new rows, because its place stays',
        list(following),
        [{}],
        [{ v: 9 }],
        [{}],
      ],
      [
        'keeps the value of a fragment below an object, where its place goes away',
        object({ d: list(following) }),
        { d: [{}] },
        { d: [{ v: 9 }] },
        { d: [{ v: 9 }] },
      ],
    ])('%s', (_title, field, former, written, last) => {
      const fragments = [
        fragment('/on === 2', { p: number }),
        fragment('/on !== 3', { p: field }),
      ];
      if (!isNumberFirst) fragments.reverse();
      const { root } = replayInputs(
        object({ on: number }, ...fragments) as AuthoredSchema,
        { on: 1, p: former },
        [],
      );
      expect(() => applyInput(root, { merge: { on: 2, p: written } })).toThrow(
        'conflict',
      );
      expect(root.outputValue).toEqual({ on: 2 });
      applyInput(root, { set: ['/on', 1] });
      expect(root.outputValue).toEqual({ on: 1, p: last });
    });
  },
);

/** Every result is the answer of the Lean model. */
describe('a value the form opens with, hidden by the `active` of its field', () => {
  // Nothing was in effect before a form opens, so the declarations that apply then divide its data.
  describe.each([
    [
      'an object',
      object({ a: number }),
      object({ v: number }),
      { a: 1, v: 2, u: 3 },
      { a: 1, u: 3 },
    ],
    ['a list', list(), list(number), [2, 2], [undefined, undefined]],
    [
      'a list in an object',
      object({ l: list() }),
      object({ l: list(number) }),
      { l: [1, 2] },
      { l: [undefined, undefined] },
    ],
  ])('%s', (_title, field, declared, loaded, last) => {
    const schema = object(
      { on: number, p: shown('/on === 1', field) },
      fragment('/on === 2', { p: declared }),
    ) as AuthoredSchema;
    const open = () =>
      replayInputs(schema, { on: 2, p: loaded }, [{ set: ['/on', 1] }]);

    it('keeps what a fragment declared hidden after it opens', () => {
      expect(open().outputs).toEqual([{ on: 2 }, { on: 1, p: last }]);
    });

    it('keeps what a fragment declared hidden after it is reset', () => {
      const { root } = open();
      root.resetSubtree();
      applyInput(root, { set: ['/on', 1] });
      expect(root.outputValue).toEqual({ on: 1, p: last });
    });
  });
});
