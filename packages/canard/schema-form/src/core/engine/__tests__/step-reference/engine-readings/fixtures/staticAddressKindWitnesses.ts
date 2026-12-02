import type { Kind, Reading, Schema } from '../../types';

const boolean = { type: 'boolean' };
const string = { type: 'string' };
const number = { type: 'number' };
const kinds: readonly Kind[] = [
  'object',
  'array',
  'string',
  'number',
  'integer',
  'boolean',
  'null',
];

interface Witness {
  /** Stable label for a schema whose selection changes the kind evidence. */
  name: string;
  /** Authored document supplied to the reference. */
  schema: Schema;
  /** Address of the field being observed. */
  path: string;
  /** Complete load source at the form root. */
  load: unknown;
  /** Writes performed after load in order. */
  writes?: { path: string; value: unknown }[];
  /** Expected observations in operation order. */
  readings: readonly [readonly Kind[], Reading['nodeType'], unknown][];
}

/** Place a conditional shape at its parent. */
const gated = (active: string, properties: Schema) => ({
  controls: { active },
  properties,
});

/** Give the array position its own prefix shape beside the plain-disjunction item. */
const arrayWitness = (hasParentGate: boolean) => ({
  type: 'object',
  properties: { base: boolean, overlay: boolean },
  allOf: [
    gated('./base', {
      list: {
        type: ['array', 'boolean'],
        anyOf: [{ items: { type: ['string', 'number'], title: 'Item' } }],
      },
    }),
    {
      ...(hasParentGate && { controls: { active: './overlay' } }),
      properties: {
        list: {
          type: 'array',
          prefixItems: [
            { type: ['number', 'array'], controls: { active: '/overlay' } },
          ],
        },
      },
    },
  ],
});

/** D41 fallback and lifetime witnesses. */
export const staticAddressKindWitnesses: Witness[] = [
  {
    name: 'T1: one authored kind with the typed declaration off',
    schema: {
      type: 'object',
      properties: { on: boolean, f: { title: 'F' } },
      allOf: [gated('./on', { f: string })],
    },
    path: '/f',
    load: { on: false },
    readings: [[['string'], 'string', undefined]],
  },
  {
    name: 'T2: two authored kinds with the typed declaration off',
    schema: {
      type: 'object',
      properties: { on: boolean, f: { title: 'F' } },
      allOf: [gated('./on', { f: { type: ['string', 'number'] } })],
    },
    path: '/f',
    load: { on: false },
    readings: [[['string', 'number'], 'union', undefined]],
  },
  ...[false, true].map(
    (hasParentGate): Witness => ({
      name: hasParentGate
        ? 'T4: prefix shape behind an ancestor gate'
        : 'T3: prefix shape behind its own gate',
      schema: arrayWitness(hasParentGate),
      path: '/list/0',
      load: { base: true, overlay: false, list: [2, 'tail'] },
      readings: [[['string', 'number'], 'union', 2]],
    }),
  ),
  {
    name: 'T5: a conditional in-field alternative supplies no static kind',
    schema: {
      type: 'object',
      properties: { mode: string },
      allOf: [
        gated('./mode === "text"', { f: string }),
        gated('./mode === "count"', {
          f: {
            oneOf: [
              { type: 'number', controls: { active: '../mode === "both"' } },
            ],
          },
        }),
      ],
    },
    path: '/f',
    load: { mode: 'text', f: 'hello' },
    writes: [{ path: '/mode', value: 'count' }],
    readings: [
      [['string'], 'string', 'hello'],
      [['string'], 'string', 'hello'],
    ],
  },
  {
    name: 'a fixed string row keeps its value throughout a kind conflict',
    schema: {
      type: 'object',
      properties: { a: boolean, v: string },
      allOf: [gated('./a', { v: number })],
    },
    path: '/v',
    load: { a: false, v: 'x' },
    writes: [
      { path: '/a', value: true },
      { path: '/a', value: false },
    ],
    readings: [
      [['string'], 'string', 'x'],
      [['string'], 'string', 'x'],
      [['string'], 'string', 'x'],
    ],
  },
  {
    name: 'a conflict without fixed evidence keeps the first row and accepts both static kinds',
    schema: {
      type: 'object',
      properties: { a: boolean, b: boolean },
      allOf: [gated('./a', { v: string }), gated('./b', { v: number })],
    },
    path: '/v',
    load: { a: true, b: true, v: 'x' },
    readings: [[['string', 'number'], 'string', 'x']],
  },
  {
    name: 'an inferred static object kind retains null from an ungated alternative',
    schema: {
      type: 'object',
      properties: {
        pet: {
          oneOf: [
            {
              type: ['object', 'null'],
              properties: { kind: { const: 'cat' } },
            },
            { type: 'object', properties: { kind: { const: 'dog' } } },
          ],
        },
      },
    },
    path: '/pet',
    load: { pet: null },
    readings: [[['object', 'null'], 'object', null]],
  },
  {
    name: 'an unmatched tag is admitted without taking facets from the lift',
    schema: {
      type: 'object',
      controls: { discriminator: 'tag' },
      oneOf: [
        { properties: { tag: { const: 'a', title: 'A' } } },
        { properties: { tag: { const: 'b', title: 'B' } } },
      ],
    },
    path: '/tag',
    load: { tag: 'a' },
    writes: [
      { path: '/tag', value: '?' },
      { path: '/tag', value: 'b' },
    ],
    readings: [
      [['string'], 'string', 'a'],
      [['string'], 'string', '?'],
      [['string'], 'string', 'b'],
    ],
  },
  {
    name: 'a lone selected tag lift leaves its branch facets unselected',
    schema: {
      type: 'object',
      properties: { text: boolean, numeric: boolean },
      allOf: [
        gated('./text', {
          filter: {
            type: 'object',
            controls: { discriminator: 'tag' },
            oneOf: [
              { properties: { tag: { const: 'a', title: 'A', default: 'a' } } },
            ],
          },
        }),
        gated('./numeric', {
          filter: {
            type: 'object',
            controls: { discriminator: 'tag' },
            oneOf: [
              { properties: { tag: { const: 1, title: 'N', default: 1 } } },
            ],
          },
        }),
      ],
    },
    path: '/filter/tag',
    load: { text: true, numeric: false, filter: { tag: '?' } },
    readings: [[['string', 'number'], 'union', '?']],
  },
  {
    name: 'a virtual group keeps every kind',
    schema: {
      type: 'object',
      properties: { left: string, right: string },
      options: { virtual: { span: { fields: ['left', 'right'] } } },
    },
    path: '/span',
    load: { left: 'a' },
    readings: [[kinds, 'virtual', ['a', undefined]]],
  },
];
