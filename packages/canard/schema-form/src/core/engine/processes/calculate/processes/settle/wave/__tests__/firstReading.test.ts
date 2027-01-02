import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const fragment = (active: string, ...names: string[]) => ({
  controls: { active },
  properties: Object.fromEntries(names.map((name) => [name, number])),
});
const object = (properties: object, ...allOf: object[]) => ({
  type: 'object',
  properties,
  ...(allOf.length > 0 && { allOf }),
});
const list = (items: object) => ({ type: 'array', items });
/** `w` is a field only while `v` has no value, so a row that briefly reads no `v` drops an undeclared `w`. */
const guarded = object(
  { m: number, v: number },
  fragment('./v === undefined', 'w'),
);
/** `w` belongs to `m === 1`, and `z` to a row that shows no `w`. */
const chained = object(
  { m: number },
  fragment('./m === 1', 'w'),
  fragment('./w === undefined', 'z'),
);
const sub = (items: object) => object({ m: number, sub: list(items) });

type Row = Record<string, unknown>;
type Case = [
  title: string,
  items: object,
  rows: Row[],
  input: Input,
  result: Row[],
];

/** Every result is the answer of the Lean model. */
describe('a moved row is first read through its new position', () => {
  it.each<Case>([
    [
      'the layout of a row the input ended',
      guarded,
      [{}, { v: 1, w: 1 }],
      { remove: ['', 0] },
      [{ v: 1, w: 1 }],
    ],
    [
      'the layout of the inner row at the same place',
      sub(guarded),
      [{ sub: [{ v: 2, w: 1 }] }, { sub: [{ v: 3, w: 4 }, {}] }],
      { insert: ['', 0, {}] },
      [{}, { sub: [{ v: 2, w: 1 }] }, { sub: [{ v: 3, w: 4 }, {}] }],
    ],
    [
      'the open fields of an inner row past the length there',
      sub(guarded),
      [{ sub: [{ v: 2, w: 1 }] }, {}],
      { insert: ['', 0, {}] },
      [{}, { sub: [{ v: 2, w: 1 }] }, {}],
    ],
    [
      'the open fields of what lies in such an inner row',
      sub(sub(object({ m: number }, fragment('./m !== 1', 'w')))),
      [{ sub: [] }, { sub: [{ sub: [{ m: 1, w: 5 }] }] }],
      { remove: ['', 0] },
      [{ sub: [{ sub: [{ m: 1, w: 5 }] }] }],
    ],
    [
      'no conditional field past the previous length',
      chained,
      [{ m: 1, w: 2, z: 3 }],
      { insert: ['', 0, {}] },
      [{}, { m: 1, w: 2 }],
    ],
    [
      'no conditional field of an inner row either',
      sub(chained),
      [{ sub: [{ m: 1, w: 2, z: 3 }] }],
      { insert: ['', 0, {}] },
      [{}, { sub: [{ m: 1, w: 2 }] }],
    ],
  ])('%s', (_title, items, rows, input, result) => {
    const schema = list(items) as AuthoredSchema;
    expect(replayInputs(schema, rows, [input]).outputs[1]).toEqual(result);
  });
});

describe('a condition outside the list', () => {
  const rows = list(object({ m: number }));
  /** `w` is an undeclared key of `y` until the first row shows no `m`. */
  const watching = object({
    y: object({}, fragment('/rows/0/m === undefined', 'w')),
    rows,
  }) as AuthoredSchema;

  it('sees a row at once that takes the place of another', () => {
    const y = { w: 2 };
    const start = { y, rows: [{ m: 2 }, { m: 3 }] };
    const { outputs } = replayInputs(watching, start, [
      { insert: ['/rows', 0, { m: 1 }] },
      { remove: ['/rows', 0] },
    ]);
    expect(outputs).toEqual([
      start,
      { y, rows: [{ m: 1 }, { m: 2 }, { m: 3 }] },
      start,
    ]);
  });

  it('opens a field in the step that brings the first row', () => {
    const schema = object({ rows }, fragment('/rows/0/m === 1', 't'));
    const written = { rows: [{ m: 1 }], t: 2 };
    expect(
      replayInputs(schema as AuthoredSchema, { rows: [] }, [{ merge: written }])
        .outputs[1],
    ).toEqual(written);
  });
});

it('does not show a field of a hidden object before the object', () => {
  const o = {
    ...guarded,
    controls: { active: '../v === undefined' },
  };
  const { outputs } = replayInputs(
    list(object({ v: number, o })) as AuthoredSchema,
    [],
    [{ push: ['', { o: { v: 3, w: 1 } }] }],
  );
  expect(outputs[1]).toEqual([{ o: { v: 3 } }]);
});

describe('a condition reads a row or an object below an address of two types while its row arrives', () => {
  const contents = {
    'the row of a list': ['/0', list(object({ x: number })), [{ x: 5 }]],
    'an object in an object': ['/y', object({ y: object({ x: number }) }), { y: { x: 5 } }],
    'a number': ['/0/x', list(object({ x: number })), [{ x: 5 }]],
  } as const;
  it.each(Object.entries(contents))('%s', (_, [below, own, value]) => {
    const declare = (active: string, l: object) => ({ controls: { active }, properties: { l } });
    const schema = {
      type: 'object',
      properties: {
        on: number,
        mark: number,
        d: list(object({}, declare('/on === 1', own), declare('/on === 2', number))),
        g: { ...number, default: 99, controls: { active: `/d/0/l${below} === undefined` } },
      },
      allOf: [{ controls: { active: '/mark === 1' }, properties: { g: { default: 6 } } }],
    };
    const { outputs } = replayInputs(
      schema as AuthoredSchema,
      { on: 1, mark: 0, d: [{ l: value }] },
      [{ insert: ['/d', 0, { l: value }] }, { merge: { mark: 1 } }, { merge: { on: 0 } }],
    );
    // A field that shows for a moment keeps the default of that moment.
    expect(outputs[3]).toMatchObject({ g: 6 });
  });
});
