import { expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const object = (properties: object, rest: object = {}) =>
  ({ type: 'object', properties, ...rest }) as AuthoredSchema;
const nullable = (properties: object, rest: object = {}) =>
  object(properties, { ...rest, type: ['object', 'null'] });
/** `p` accepts null and shows while `g` is 1. Its field `f` lies two objects below. */
const appearing = (f: object) =>
  object({
    g: number,
    p: nullable(
      { s: object({ t: object({ f }) }) },
      { controls: { active: '/g === 1' } },
    ),
  });
const five = { s: { t: { f: 5 } } };

/** The outputs after the load are answers of the model. */
it.each<[string, AuthoredSchema, unknown, Input[], unknown[]]>([
  [
    'ends the values a field below kept, also for a later object',
    appearing(number),
    { g: 0, p: five },
    [{ merge: { g: 1, p: null } }, { merge: { p: { s: {} } } }],
    [{ g: 1, p: null }, { g: 1 }],
  ],
  [
    'ends the values that showed before the object left',
    appearing(number),
    { g: 1, p: five },
    [
      { set: ['/g', 0] },
      { merge: { g: 1, p: null } },
      { merge: { p: { s: {} } } },
    ],
    [{ g: 0 }, { g: 1, p: null }, { g: 1 }],
  ],
  [
    'gives no default to a field below',
    appearing({ ...number, default: 8 }),
    { g: 0 },
    [{ merge: { g: 1, p: null } }],
    [{ g: 1, p: null }],
  ],
])(
  'null in an object that appears %s',
  (_title, schema, initial, inputs, outputs) => {
    expect(replayInputs(schema, initial, inputs).outputs.slice(1)).toEqual(
      outputs,
    );
  },
);

const row = nullable({ x: number });
/** Declare the list `s` while `active` holds, so one condition shows the list and its rows. */
const listing = (items: object, active: string) => ({
  controls: { active },
  properties: { s: { type: 'array', items } },
});
const hide: Input = { set: ['/on', 0] };

/** The outputs after the load are answers of the model. */
it.each<[string, AuthoredSchema, unknown, Input[], unknown[]]>([
  [
    'with the list in a fragment',
    object({ on: number }, { allOf: [listing(row, '/on !== 0')] }),
    { on: 1, s: [null, { x: 1 }] },
    [hide, { merge: { on: 1, s: [{ x: 3 }, null, { x: 4 }] } }],
    [{ on: 0 }, { on: 1, s: [{ x: 3 }, null, { x: 4 }] }],
  ],
  [
    'with the list in an object',
    object({
      on: number,
      b: object(
        { s: { type: 'array', items: row } },
        { controls: { active: '/on !== 0' } },
      ),
    }),
    { on: 1, b: { s: [null] } },
    [hide, { merge: { on: 1, b: { s: [{ x: 3 }] } } }],
    [{ on: 0 }, { on: 1, b: { s: [{ x: 3 }] } }],
  ],
  [
    'for rows of another type, which later take an object they cannot read',
    object(
      { on: number },
      {
        allOf: [
          listing(row, '/on === 1'),
          listing({ type: ['array', 'null'], items: number }, '/on === 2'),
        ],
      },
    ),
    { on: 1, s: [null] },
    [hide, { merge: { on: 2, s: [[]] } }, { merge: { on: 2, s: [{ x: 3 }] } }],
    [{ on: 0 }, { on: 2, s: [[]] }, { on: 2, s: [undefined] }],
  ],
])(
  'a row that was null as its list left takes what the input shows it with, %s',
  (_title, schema, initial, inputs, outputs) => {
    expect(replayInputs(schema, initial, inputs).outputs.slice(1)).toEqual(
      outputs,
    );
  },
);

const undeclaredAfter = (items: object) => ({
  ...items,
  allOf: [
    { controls: { active: './x === undefined' }, properties: { v: number } },
  ],
});

/** `v` is declared while the row is null. The outputs after the load are answers of the model. */
it.each<[string, AuthoredSchema, unknown, Input[], unknown[]]>([
  [
    'in a list',
    object({ s: { type: 'array', items: undeclaredAfter(row) } }),
    { s: [null] },
    [{ overwrite: { s: [{ x: 1, v: 5 }] } }],
    [{ s: [{ x: 1, v: 5 }] }],
  ],
  [
    'in a list that left and came back',
    object(
      { on: number },
      { allOf: [listing(undeclaredAfter(row), '/on === 2')] },
    ),
    { on: 2, s: [{ x: 3, v: 5 }, null] },
    [
      hide,
      { overwrite: { on: 2, s: [null] } },
      { merge: { s: [{ x: 1, v: 5 }, null] } },
    ],
    [{ on: 0 }, { on: 2, s: [null] }, { on: 2, s: [{ x: 1, v: 5 }, null] }],
  ],
])(
  'an object in place of a null row keeps a name its other fields leave undeclared, %s',
  (_title, schema, initial, inputs, outputs) => {
    expect(replayInputs(schema, initial, inputs).outputs.slice(1)).toEqual(
      outputs,
    );
  },
);

/** `o` stops accepting null in the step that writes it, so its field leaves and appears again. The Lean model answers so. */
it('gives a field its default in an object that no longer accepts the null written to it', () => {
  const o = nullable({ b: { ...number, default: 3 } });
  const schema = object(
    { on: number, o },
    {
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: { o: { type: 'object' } },
        },
      ],
    },
  );
  const { outputs } = replayInputs(schema, { on: 2 }, [
    { overwrite: { on: 1, o: null } },
  ]);
  expect(outputs[1]).toEqual({ on: 1, o: { b: 3 } });
});

/** A piece keeps the null of `p` from showing while `mode` is 0, and `y` shows below it already. */
const narrowed = (levels: number, x: object, more: object = {}) => {
  let below: AuthoredSchema = object({ x, ...more });
  for (let level = 0; level < levels; level++) below = object({ y: below });
  return object({
    mode: number,
    p: {
      ...below,
      type: ['object', 'null'],
      allOf: [{ type: 'object', controls: { active: '/mode === 0' } }],
    },
  });
};
const shown = { controls: { active: '/mode === 1' } };
const rows = (schema: AuthoredSchema) => {
  const { mode, p } = (schema as { properties: Record<string, object> })
    .properties;
  return object({ mode, l: { type: 'array', items: object({ p }) } });
};

/** The outputs after the load are answers of the model. */
it.each([0, 1, 2, 3])(
  'a null that a piece kept from showing stays when a field %i objects below it appears',
  (levels) => {
    const back: Input[] = [{ set: ['/mode', 1] }, { set: ['/mode', 0] }];
    const schema = narrowed(levels, { ...number, default: 7, ...shown });
    expect(
      replayInputs(schema, { mode: 0, p: null }, [...back, back[0]]).outputs,
    ).toEqual([
      { mode: 0 },
      { mode: 1, p: null },
      { mode: 0 },
      { mode: 1, p: null },
    ]);
    expect(
      replayInputs(rows(schema), { mode: 0, l: [{ p: null }] }, back)
        .outputs[1],
    ).toEqual({ mode: 1, l: [{ p: null }] });
  },
);
