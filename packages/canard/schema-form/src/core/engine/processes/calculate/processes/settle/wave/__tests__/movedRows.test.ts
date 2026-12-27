import { expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const numbers = { type: 'array', items: number } as const;
const list = { type: 'array' } as const;
const object = (properties: object) => ({ type: 'object', properties });
const when = (active: string, properties: object) => ({
  controls: { active },
  properties,
});
/** A form whose first row has another declaration than the rows after it. */
const tuple = (first: object, rest?: object, more: object = {}) =>
  ({
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        prefixItems: [first],
        ...(rest && { items: rest }),
      },
      on: number,
    },
    ...more,
  }) as AuthoredSchema;

type Case = [
  title: string,
  schema: AuthoredSchema,
  rows: unknown[],
  inputs: readonly Input[],
  output: unknown,
];

/** The rows an input moves over the end of `prefixItems`. The outputs are the model's. */
it.each<Case>([
  [
    'drops what a list showed where the new declaration has a field',
    tuple(list, numbers),
    [[7]],
    [{ insert: ['/rows', 0, []] }],
    { rows: [[], [undefined]] },
  ],
  [
    'hides the value of a field that the new declaration lacks',
    tuple(numbers, list),
    [[7]],
    [{ insert: ['/rows', 0, []] }],
    { rows: [[], [undefined]] },
  ],
  [
    'gives the value of a field back when the row returns',
    tuple(numbers, list),
    [[7]],
    [{ insert: ['/rows', 0, []] }, { remove: ['/rows', 0] }],
    { rows: [[7]] },
  ],
  [
    'leaves the rows of a list a number could not read to the list',
    tuple(object({ v: number }), object({ v: list })),
    [{ v: [8] }],
    [{ insert: ['/rows', 0, {}] }],
    { rows: [{}, { v: [8] }] },
  ],
  [
    'gives a field that was empty no default',
    tuple({ ...number, default: 3 }, number),
    [7, null],
    [{ remove: ['/rows', 0] }],
    { rows: [undefined] },
  ],
  [
    'gives an empty field no default where a number is declared before its list',
    tuple(
      {
        ...object({}),
        allOf: [
          when('/on === 1', { r: number }),
          when('/on !== 1', {
            r: { ...list, items: { ...number, default: 4 } },
          }),
        ],
      },
      object({ r: numbers }),
    ),
    [{}, { r: [null] }],
    [{ remove: ['/rows', 0] }],
    { rows: [{ r: [undefined] }] },
  ],
  [
    'hides a row whose declaration goes with the row before it',
    tuple(object({}), undefined, {
      allOf: [
        when('/rows/0/u === 1', { rows: { ...list, items: object({}) } }),
      ],
    }),
    [{ u: 1 }],
    [{ insert: ['/rows', 0, {}] }],
    { rows: [{}, undefined] },
  ],
  [
    'keeps the value of a field that a number hides until the list returns',
    tuple(object({ r: numbers }), {
      ...object({}),
      allOf: [
        when('/on === 1', { r: numbers }),
        when('/on !== 1', { r: number }),
      ],
    }),
    [{ r: [7] }],
    [{ insert: ['/rows', 0, {}] }, { set: ['/on', 1] }],
    { rows: [{}, { r: [7] }], on: 1 },
  ],
])('%s', (_title, schema, rows, inputs, output) => {
  expect(replayInputs(schema, { rows }, inputs).outputs.at(-1)).toEqual(output);
});

/** The list ends where its output does, so the value it shows has to be in that output when the condition is asked. */
it('lets a condition read what a list that trims its output showed', () => {
  const flag = {
    ...number,
    default: 5,
    controls: { active: '/rows/1/inner/1 !== undefined' },
  };
  const schema = tuple(
    object({ inner: { ...list, prefixItems: [object({})] } }),
    object({
      inner: {
        ...list,
        prefixItems: [object({})],
        items: object({ flag }),
        options: { omitTrailingEmpty: true },
      },
    }),
  );
  const { outputs } = replayInputs(
    schema,
    { rows: [{ inner: [{}, { a: 2 }] }] },
    [{ insert: ['/rows', 0, {}] }],
  );
  expect(outputs[1]).toEqual({ rows: [{}, { inner: [{}, { flag: 5 }] }] });
});

/** The condition is asked first while the list still shows the value, so the object the default made stays. */
it.each([
  ['a list', (row: object) => row, '/rows/1/1', [null], [{}]],
  [
    'an object',
    (inner: object) => object({ inner }),
    '/rows/1/inner/1',
    { inner: [null] },
    { inner: [{}] },
  ],
] as const)(
  'lets a condition read what the list of a moved row, %s, showed',
  (_title, wrap, place, added, first) => {
    const flag = {
      ...number,
      default: 5,
      controls: { active: `${place} !== undefined` },
    };
    const schema = tuple(
      wrap({ type: 'array', prefixItems: [object({ flag })] }),
      wrap({ type: 'array', prefixItems: [object({})], items: number }),
    );
    const rows = 'inner' in added ? [{ inner: [{}, {}] }] : [[{}, {}]];
    const { outputs } = replayInputs(schema, { rows }, [
      { insert: ['/rows', 0, added] },
    ]);
    expect((outputs[1] as { rows: unknown[] }).rows[0]).toEqual(first);
  },
);

/** A caller's list can hold a hole, which JSON cannot write, so the model is not asked about these two. */
it.each<
  [
    title: string,
    schema: object,
    initial: unknown,
    inputs: Input[],
    output: unknown,
  ]
>([
  [
    'moves',
    { type: 'array', prefixItems: [number], items: list },
    [new Array(1)],
    [{ insert: ['', 0, 1] }],
    [1, [undefined]],
  ],
  [
    'opens under a number',
    {
      ...object({ g: number }),
      allOf: [when('/g === 1', { v: number }), when('/g !== 1', { v: list })],
    },
    { g: 1, v: new Array(1) },
    [],
    { g: 1 },
  ],
])(
  'reads a hole of a list that %s as an empty place',
  (_title, schema, initial, inputs, output) => {
    const { outputs } = replayInputs(schema as AuthoredSchema, initial, inputs);
    expect(outputs.at(-1)).toEqual(output);
  },
);
