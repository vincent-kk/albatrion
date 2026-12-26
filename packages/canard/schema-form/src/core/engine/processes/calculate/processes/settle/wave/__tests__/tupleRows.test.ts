import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const object = (properties: object, ...allOf: object[]) => ({
  type: 'object',
  properties,
  ...(allOf.length > 0 && { allOf }),
});
const list = (items: object) => ({ type: 'array', items });
const fragment = (active: string, name: string) => ({
  controls: { active },
  properties: { [name]: number },
});
/** An array whose first row is declared apart from the others. */
const tuple = (first: object, items: object) =>
  ({ type: 'array', prefixItems: [first], items }) as AuthoredSchema;

const ahead: Input = { insert: ['', 0, {}] };
const back: Input = { remove: ['', 0] };

type Case = [
  title: string,
  schema: AuthoredSchema,
  row: unknown,
  inputs: Input[],
  results: unknown[],
];

/** Every result is the answer of the Lean model. */
describe('a row that leaves the first place of a tuple', () => {
  it.each<Case>([
    [
      'takes its keys along, and shows a field again when it returns',
      tuple(object({ v: number }), object({})),
      { v: 0, w: 9 },
      [ahead, back],
      [[{}, { w: 9 }], [{ v: 0, w: 9 }]],
    ],
    [
      'loses a key where a field is declared',
      tuple(object({}), object({ m: { ...number, default: 8 } })),
      { m: 4 },
      [ahead, back],
      [[{}, { m: 8 }], [{}]],
    ],
    [
      'keeps a key while the field there is hidden',
      tuple(
        object({ v: number }),
        object({ v: number }, fragment('./v === 1', 'p')),
      ),
      { v: 0, p: 7 },
      [ahead, { set: ['/1/v', 1] }],
      [
        [{}, { v: 0, p: 7 }],
        [{}, { v: 1 }],
      ],
    ],
    [
      'keeps a key that a condition on a field it brings hides',
      tuple(
        object({ v: number }),
        object({ v: number }, fragment('./v === undefined', 'p')),
      ),
      { v: 2, p: 7 },
      [ahead],
      [[{}, { v: 2, p: 7 }]],
    ],
    [
      'keeps a key that the active of a field there hides',
      tuple(
        object({ m: number }),
        object({
          m: number,
          p: { ...number, controls: { active: '../m !== 1' } },
        }),
      ),
      { m: 1, p: 7 },
      [ahead, { set: ['/1/m', 2] }],
      [
        [{}, { m: 1, p: 7 }],
        [{}, { m: 2 }],
      ],
    ],
    [
      'brings the original of a hidden field',
      tuple(
        object({
          v: number,
          p: { ...number, controls: { active: '../v === 1' } },
        }),
        object({ v: number, p: number }),
      ),
      { v: 0, p: 7 },
      [ahead],
      [[{}, { v: 0, p: 7 }]],
    ],
    [
      'divides an object inside it the same way',
      tuple(
        object({ o: object({ a: number }) }),
        object({ o: object({ b: number }) }),
      ),
      { o: { a: 1, b: 2, c: 3 } },
      [ahead, back],
      [[{}, { o: { c: 3 } }], [{ o: { a: 1, c: 3 } }]],
    ],
    [
      'moves what waits in an inner row with that row',
      tuple(
        object({ l: list(object({ a: number })) }),
        object({ l: list(object({ b: number })) }),
      ),
      { l: [{ a: 1 }, { a: 2 }] },
      [ahead, { insert: ['/1/l', 0, {}] }, back],
      [
        [{}, { l: [{}, {}] }],
        [{}, { l: [{}, {}, {}] }],
        [{ l: [{}, { a: 1 }, { a: 2 }] }],
      ],
    ],
    [
      'brings only the rows a list in it has',
      tuple(
        object({
          l: { type: 'array', prefixItems: [number, number], items: number },
        }),
        object({ l: list(number) }),
      ),
      { l: [1] },
      [ahead],
      [[{}, { l: [1] }]],
    ],
    [
      'does not read the keys of a value whose place has another type',
      tuple(number, object({ o: object({ a: number }), l: list(number) })),
      { o: { a: 1 }, l: [1], z: 2 },
      [{ insert: ['', 0, 3] }],
      [[3, { z: 2 }]],
    ],
    [
      'does not read the rows of a value whose place has another type',
      tuple(number, list(number)),
      [4],
      [{ insert: ['', 0, 3] }],
      [[3, [undefined]]],
    ],
    [
      'brings a whole value to a place of another type',
      tuple(object({ o: object({ a: number }) }), object({ o: number })),
      { o: { a: 4, c: 1 } },
      [ahead, back],
      [[{}, {}], [{ o: { a: 4, c: 1 } }]],
    ],
  ])('%s', (_title, schema, row, inputs, results) => {
    expect(replayInputs(schema, [row], inputs).outputs.slice(1)).toEqual(
      results,
    );
  });
});

/** The row at the later place reads `v` as text or as an object. */
const offers = [
  { controls: { active: './k === 0' }, properties: { v: { type: 'string' } } },
  {
    controls: { active: './k === 1' },
    properties: { v: object({ a: number }) },
  },
];

it.each([
  ['first', [...offers].reverse()],
  ['last', offers],
])(
  'keeps a waiting original when the object type is declared %s',
  (_order, allOf) => {
    const { outputs } = replayInputs(
      tuple(
        object({ k: number, v: object({ a: number, b: number }) }),
        object({ k: number }, ...allOf),
      ),
      [{ k: 1, v: { a: 1, b: 2 } }],
      [ahead, { set: ['/1/v', { a: 1, z: 3 }] }, back],
    );
    expect(outputs.at(-1)).toEqual([{ k: 1, v: { a: 1, b: 2, z: 3 } }]);
  },
);

describe('an empty field that a moved row showed before', () => {
  const n = { ...number, controls: { derived: '../m + 1' } };
  const filled = { ...number, default: 9 };
  const rows = (active?: string) => ({
    ...list(object({ f: filled })),
    ...(active && { controls: { active } }),
  });
  const plain = object({
    m: number,
    n,
    f: number,
    l: list(object({ f: number })),
  });

  /** Every result is the answer of the Lean model. */
  it.each<[string, object, object]>([
    [
      'stays empty where the first step shows it',
      { f: { ...filled, controls: { active: '../m === 1' } } },
      { m: 1, n: 2 },
    ],
    [
      'takes a default where only a rule shows it',
      { f: { ...filled, controls: { active: '../n === 2' } } },
      { m: 1, n: 2, f: 9 },
    ],
    [
      'stays empty in the rows of a list',
      { l: rows() },
      { m: 1, n: 2, l: [{}] },
    ],
    [
      'takes a default in rows whose list a condition shows',
      { l: rows('../m === 1') },
      { m: 1, n: 2, l: [{ f: 9 }] },
    ],
  ])('%s', (_title, fields, result) => {
    const items = object({ m: number, n, ...fields });
    const { outputs } = replayInputs(
      tuple(plain, items),
      [{ m: 1, n: 0, l: [{}] }],
      [ahead],
    );
    expect(outputs[1]).toEqual([{}, result]);
  });

  it('takes the default also behind a row inserted without a value', () => {
    const later = {
      ...object({ a: filled }),
      controls: { active: '/n === 2' },
    };
    const length = { ...number, controls: { derived: '(../l || []).length' } };
    const l = tuple(object({ a: number, b: number }), later);
    const { root } = replayInputs(
      object({ n: length, l }) as AuthoredSchema,
      { n: 1, l: [{}] },
      [{ insert: ['/l', 0, undefined] }],
    );
    expect(root.outputValue).toEqual({ n: 2, l: [{}, { a: 9 }] });
  });
});

describe('the original of a field that a row has no place for', () => {
  const schema = tuple(object({ v: number }), object({ k: number }));

  it.each<[string, Input, unknown]>([
    ['stays when the row is written', { set: ['/1', { v: 3 }] }, { v: 7 }],
    ['ends when the row takes no object', { set: ['/1', null] }, undefined],
    ['ends when the list is written', { set: ['', [{}, { k: 3 }]] }, {}],
  ])('%s', (_title, input, row) => {
    const { outputs } = replayInputs(schema, [{ v: 7 }], [ahead, input, back]);
    expect((outputs[3] as unknown[])[0]).toEqual(row);
  });

  it('ends when another value takes a place of another type', () => {
    const { outputs } = replayInputs(
      tuple(object({ a: number }), number),
      [{ a: 1, c: 3 }],
      [ahead, { set: ['/1', 5] }, back],
    );
    expect(outputs[3]).toEqual([undefined]);
  });

  it('does not pass to a row that comes later', () => {
    const { outputs } = replayInputs(
      schema,
      [{ v: 7 }],
      [ahead, { remove: ['', 1] }, { push: ['', { k: 1 }] }, back],
    );
    expect(outputs[4]).toEqual([{}]);
  });

  it('ends with the value of an object in the row', () => {
    const { outputs } = replayInputs(
      tuple(
        object({ o: object({ a: number }) }),
        object({ o: object({ b: number }) }),
      ),
      [{ o: { a: 1, c: 3 } }],
      [ahead, { set: ['/1/o', undefined] }, back],
    );
    expect(outputs[3]).toEqual([{}]);
  });
});
