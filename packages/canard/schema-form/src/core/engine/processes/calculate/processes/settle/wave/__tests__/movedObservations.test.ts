import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import {
  type ArrayNode,
  type FieldNode,
  SetValueOption,
} from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const derived = (expression: string) => ({
  ...number,
  controls: { derived: expression },
});
const node = { $ref: '#/$defs/node' };
/** A list whose first row and other rows take the declarations of one definition, or declare the same apart. */
const list = (row: object, isShared = true) =>
  ({
    type: 'object',
    properties: {
      r: isShared
        ? { type: 'array', prefixItems: [node], items: node }
        : { type: 'array', prefixItems: [row], items: row },
    },
    ...(isShared && { $defs: { node: row } }),
  }) as AuthoredSchema;
const row = (properties: object) => ({ type: 'object', properties });
const sibling = row({ v: number, d: derived('../v + 1') });

type Case = [
  title: string,
  schema: AuthoredSchema,
  rows: unknown[],
  inputs: readonly Input[],
  output: unknown[],
];

/** A value the caller wrote over a formula stays until what the formula reads changes. The outputs are the model's. */
it.each<Case>([
  [
    'keeps it where the same declaration reads the same',
    list(sibling),
    [{ v: 1, d: 9 }],
    [{ insert: ['/r', 0, { v: 1 }] }],
    [
      { v: 1, d: 2 },
      { v: 1, d: 9 },
    ],
  ],
  [
    'keeps it on the way back too',
    list(sibling),
    [{ v: 1, d: 91 }],
    [
      { insert: ['/r', 0, { v: 1 }] },
      { set: ['/r/1/d', 55] },
      { remove: ['/r', 0] },
    ],
    [{ v: 1, d: 55 }],
  ],
  [
    'calculates again once what it reads changes',
    list(sibling),
    [{ v: 1, d: 9 }],
    [{ insert: ['/r', 0, { v: 1 }] }, { set: ['/r/1/v', 3] }],
    [
      { v: 1, d: 2 },
      { v: 3, d: 4 },
    ],
  ],
  [
    'calculates again where another declaration says the same',
    list(sibling, false),
    [{ v: 1, d: 9 }],
    [{ insert: ['/r', 0, { v: 1 }] }],
    [
      { v: 1, d: 2 },
      { v: 1, d: 2 },
    ],
  ],
  [
    'keeps it below a list of the row',
    list(
      row({
        l: {
          type: 'array',
          items: row({ v: number, d: derived('/r/0/l/0/v + 1') }),
        },
      }),
    ),
    [{ l: [{ v: 7, d: 91 }] }],
    [{ insert: ['/r', 0, { l: [{ v: 7 }] }] }],
    [{ l: [{ v: 7, d: 8 }] }, { l: [{ v: 7, d: 91 }] }],
  ],
])('%s', (_title, schema, r, inputs, output) => {
  expect(replayInputs(schema, { r }, inputs).outputs.at(-1)).toEqual({
    r: output,
  });
});

it.each([
  ['the same handler', true, 99],
  ['another handler', false, 7],
])(
  'gives a moved row to %s, which has seen its value or not',
  (_title, isShared, kept) => {
    const inject = () => ({ '../h': 7 });
    const giving = () => ({ ...number, controls: { inject } });
    const schema = isShared
      ? list(row({ v: giving(), h: number }))
      : ({
          type: 'object',
          properties: {
            r: {
              type: 'array',
              prefixItems: [row({ v: giving(), h: number })],
              items: row({ v: giving(), h: number }),
            },
          },
        } as unknown as AuthoredSchema);
    const { outputs } = replayInputs(schema, { r: [{ v: 6 }] }, [
      { set: ['/r/0/h', 99] },
      { insert: ['/r', 0, { v: 7 }] },
    ]);
    expect(outputs[2]).toEqual({
      r: [
        { v: 7, h: 7 },
        { v: 6, h: kept },
      ],
    });
  },
);

const numbers = { type: 'array', prefixItems: [number], items: number };
const copies = {
  ...number,
  controls: { inject: (x: unknown) => ({ '/x': x }) },
};
/** A reference to `copies`, so every place that has it has one declaration of the handler. */
const copied = { $ref: '#/$defs/copies' };
/** A row whose `d` has a formula, and one whose `d` has none. */
const [counted, plain] = [sibling, row({ v: number, d: number })];

/** Every output is the answer of the Lean model. */
it.each<
  [
    title: string,
    list: object,
    initial: object,
    inputs: readonly Input[],
    output: object,
  ]
>([
  [
    'a handler that only the first place has',
    { ...numbers, prefixItems: [copies] },
    { l: [1] },
    [{ insert: ['/l', 0, 2] }, { remove: ['/l', 0] }],
    { x: 1, l: [1] },
  ],
  [
    'a handler that only the other places have',
    { ...numbers, items: copies },
    { l: [7, 1] },
    [{ remove: ['/l', 0] }, { set: ['/x', 0] }, { insert: ['/l', 0, 2] }],
    { x: 1, l: [2, 1] },
  ],
  [
    'a formula that only the first place has',
    { type: 'array', prefixItems: [counted], items: plain },
    { l: [{ v: 1 }] },
    [
      { set: ['/l/0/d', 9] },
      { insert: ['/l', 0, { v: 5 }] },
      { set: ['/l/1/v', 3] },
      { remove: ['/l', 0] },
    ],
    { l: [{ v: 3, d: 9 }] },
  ],
  [
    'the formula of both places after the new one has hidden it',
    {
      type: 'array',
      prefixItems: [{ $ref: '#/$defs/node' }],
      items: { $ref: '#/$defs/node', controls: { active: '/on === 1' } },
    },
    { on: 0, x: 1, l: [{ v: 1 }] },
    [
      { set: ['/l/0/d', 9] },
      { insert: ['/l', 0, { v: 2 }] },
      { set: ['/x', 5] },
      { set: ['/on', 1] },
    ],
    {
      on: 1,
      x: 5,
      l: [
        { v: 2, d: 6 },
        { v: 1, d: 9 },
      ],
    },
  ],
  [
    'a default of a field that shows only once the row has its other default',
    {
      type: 'array',
      prefixItems: [
        row({
          s: { ...number, default: 1 },
          x: { ...number, default: 7, controls: { active: '../s === 1' } },
        }),
      ],
      items: row({ x: number }),
    },
    { l: [{ s: 1, x: 2 }, {}] },
    [{ remove: ['/l', 0] }],
    { l: [{ s: 1, x: 7 }] },
  ],
  [
    'a handler of a field that a later input shows',
    {
      type: 'array',
      prefixItems: [
        row({
          s: number,
          x: { ...copied, controls: { active: '../s === 1' } },
        }),
      ],
      items: row({ x: copied }),
    },
    { l: [{ s: 1, x: 2 }, { x: 3 }] },
    [{ remove: ['/l', 0] }, { set: ['/x', 23] }, { set: ['/l/0/s', 1] }],
    { x: 3, l: [{ s: 1, x: 3 }] },
  ],
])('a moved row is new to %s', (_title, l, initial, inputs, output) => {
  const schema = {
    type: 'object',
    properties: { on: number, x: number, l },
    $defs: { node: row({ v: number, d: derived('/x + 1') }), copies },
  } as unknown as AuthoredSchema;
  expect(replayInputs(schema, initial, inputs).outputs.at(-1)).toEqual(output);
});

/** A handler of a row writes 6 to `/out` where its field is 7. While `/on` is 1 a piece gives the first row a formula there. */
it.each([
  [
    'an insertion moves the row',
    { insert: ['/c', 0, { p: 3 }] },
    [{ p: 3 }, { p: 7 }],
  ],
  ['a removal moves the row', { remove: ['/c', 0] }, [{ p: 7 }]],
] as const)(
  'does not run a handler again after the formula of its field has left and %s',
  (_, move, rows) => {
    const watched = {
      ...number,
      controls: {
        inject: (value: unknown) => (value === 7 ? { '/out': 6 } : {}),
      },
    };
    const schema = {
      type: 'object',
      properties: {
        on: number,
        out: number,
        c: { type: 'array', items: row({ p: watched }) },
      },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: { c: { prefixItems: [row({ p: derived('/on + 6') })] } },
        },
      ],
    } as AuthoredSchema;
    const rowsBefore = 'remove' in move ? [{ p: 7 }, { p: 7 }] : [{ p: 7 }];
    const root = nodeFromJSONSchema({
      jsonSchema: schema as Parameters<
        typeof nodeFromJSONSchema
      >[0]['jsonSchema'],
      defaultValue: { on: 1, c: rowsBefore },
    }) as unknown as FieldNode;
    const c = root.find('/c') as ArrayNode;
    root.setValue({ on: 0 }, SetValueOption.Merge);
    root.setValue({ out: 1 }, SetValueOption.Merge);
    if ('insert' in move) c.insert(0, { p: 3 });
    else c.remove(0);
    expect(root.outputValue).toEqual({ on: 0, out: 1, c: rows });
  },
);

/** The outputs are the model's: `next` has no value, and its fields go on with the row. */
it('lets the fields of a recursive property without a value go on with their row', () => {
  const schema = {
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        prefixItems: [{ ...node, title: 'First' }],
        items: node,
      },
    },
    $defs: {
      node: row({
        on: number,
        x: { ...number, default: 7 },
        next: { ...node, controls: { active: '../on === 1' } },
      }),
    },
  } as unknown as AuthoredSchema;
  const rows = [{ on: 0 }, { on: 1, next: { x: 3 } }];
  const root = nodeFromJSONSchema({
    jsonSchema: schema as Parameters<
      typeof nodeFromJSONSchema
    >[0]['jsonSchema'],
    defaultValue: { rows },
  }) as unknown as FieldNode;
  root.find('/rows/1/next')!.setValue(undefined);
  (root.find('/rows') as ArrayNode).remove(0);
  expect(root.outputValue).toEqual({ rows: [{ on: 1, x: 7 }] });
});
