import type { Operation, Schema, Value } from '../types';

/** Authored history and the addresses to inspect at each boundary. */
interface Journey {
  /** Form shared by the operation and its fresh load. */
  schema: Schema;
  /** Steps in chronological order, including initialization. */
  operations: Operation[];
  /** Hosts observed in address order, defaulting to /p. */
  hosts?: string[];
  /** Restore this completed step after observing the last write. */
  checkpoint?: number;
  /** The history does not yield a live handle for this address. */
  cannotHold?: string;
}

const string = { type: 'string' };
const boolean = { type: 'boolean' };
const p: Schema = {
  type: ['object', 'null'],
  if: { type: 'object', minProperties: 1 },
  then: { type: 'object' },
  else: { type: 'null' },
  properties: { a: string },
};
const conditional = (switchRead: string): Schema => ({
  ...p,
  allOf: [
    {
      controls: { active: `${switchRead} === true` },
      properties: { a: { ...string, controls: { derived: '"d"' } } },
    },
  ],
});
const unconditional = {
  ...p,
  properties: {
    a: { ...string, controls: { derived: '../../sw ? "d" : "d"' } },
  },
};
const form = (host: Schema, extras: Schema = {}): Schema => ({
  type: 'object',
  properties: { p: host, sw: boolean, ...extras },
});
const load = (value: unknown): Operation => ({ kind: 'load', value });
const write = (path: string, value: unknown): Operation => ({ path, value });
const start = load({ p: {}, sw: false });
const conditionalForm = form(conditional('../sw'));
const overwrite = [
  start,
  write('/p/a', 'x'),
  write('/sw', true),
  write('/sw', false),
];
const closeForm = form(
  {
    ...p,
    properties: {
      keep: string,
      a: { ...string, controls: { derived: '"v"' } },
    },
    if: { type: 'object', minProperties: 2 },
    else: { type: ['object', 'null'] },
    allOf: [
      {
        controls: { active: '../close === true' },
        options: { terminal: true },
      },
    ],
  },
  { other: { type: 'number' }, close: boolean },
);

export const histories: Record<string, Journey[]> = {
  H1: [{ schema: form(unconditional), operations: [load({ p: {} })] }],
  H2: [
    {
      schema: form(unconditional),
      operations: [load({ p: { a: 'k' }, sw: false }), write('/sw', true)],
    },
  ],
  H3: [{ schema: conditionalForm, operations: [start, write('/p/a', 'd')] }],
  H4: [{ schema: conditionalForm, operations: overwrite }],
  H5: [
    { schema: conditionalForm, operations: overwrite, cannotHold: '/p/a' },
    {
      schema: conditionalForm,
      operations: [...overwrite, write('/p/a', 'd')],
    },
  ],
  H6: [
    {
      schema: conditionalForm,
      operations: [...overwrite, write('/p', { a: 'd' })],
    },
  ],
  H7: [
    {
      schema: form(p, {
        x: {
          ...boolean,
          controls: {
            injectTo: (value: unknown) =>
              value === true ? { '/p/a': 'k' } : undefined,
          },
        },
      }),
      operations: [load({ p: null, x: false }), write('/x', true)],
    },
  ],
  H8: [
    {
      schema: form({ ...p, properties: { a: { ...string, default: 'd' } } }),
      operations: [load({ p: {} })],
    },
  ],
  H9: [
    {
      schema: {
        type: 'object',
        properties: {
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                sw: boolean,
                q: {
                  type: 'object',
                  properties: { p: conditional('../../sw') },
                },
              },
            },
          },
        },
      },
      hosts: ['/rows/0/q/p', '/rows/1/q/p'],
      operations: [
        load({
          rows: [
            { sw: false, q: { p: {} } },
            { sw: false, q: { p: {} } },
          ],
        }),
        write('/rows/0/q/p/a', 'd'),
        write('/rows/1/q/p/a', 'x'),
        write('/rows/1/sw', true),
        write('/rows/1/sw', false),
      ],
    },
  ],
  H10: [
    {
      schema: closeForm,
      operations: [
        load({ other: 0, close: false, p: { keep: 'x' } }),
        write('/other', 1),
        write('/close', true),
      ],
    },
    {
      schema: closeForm,
      operations: [
        load({ other: 0, close: false, p: { keep: 'x' } }),
        write('/close', true),
        write('/other', 1),
      ],
    },
  ],
  H11: [
    {
      schema: form({
        ...unconditional,
        properties: { ...unconditional.properties, b: string },
      }),
      operations: [
        load({ p: { a: 'k' }, sw: false }),
        write('/sw', true),
        { path: '/p', value: { b: 'b' }, merge: true },
      ],
      checkpoint: 1,
    },
  ],
  H12: [
    {
      schema: form({
        type: ['array', 'null'],
        items: string,
        if: { type: 'array', minItems: 1 },
        then: { type: 'array' },
        else: { type: 'null' },
        controls: { derived: '../sw ? ["d"] : undefined' },
      }),
      operations: [load({ p: [], sw: false }), write('/sw', true)],
    },
  ],
  saved: [
    {
      schema: form({
        ...p,
        if: { type: 'object', minProperties: 2 },
        then: { type: 'object', title: 'On' },
        else: { type: 'object', title: 'Off' },
        properties: {
          keep: string,
          a: { ...string, controls: { derived: '"v"' } },
        },
      }),
      operations: [load({ p: { keep: 'x' } })],
    },
  ],
  reference: [
    {
      schema: {
        ...form({
          ...p,
          properties: {
            a: { $ref: '#/$defs/calculated' },
            b: { $ref: '#/$defs/plain' },
          },
        }),
        $defs: {
          calculated: {
            $ref: '#/$defs/plain',
            controls: { derived: '"v"' },
          },
          plain: string,
        },
      },
      operations: [load({ p: { a: 'a' } }), write('/p', { a: 'a', b: 'b' })],
    },
    {
      schema: form({
        ...p,
        allOf: [
          {
            controls: { active: 'false', derived: '"v"' },
            properties: { a: string },
          },
        ],
      }),
      operations: [load({ p: { a: 'k' } })],
    },
  ],
  positions: [
    {
      schema: form({
        ...p,
        properties: {
          bag: { type: 'object', properties: { '0': string } },
          list: {
            type: 'array',
            prefixItems: [{ ...string, controls: { derived: '"v"' } }, string],
          },
        },
      }),
      operations: [
        load({ p: { bag: { '0': 'object' }, list: ['a', 'b'] } }),
        write('/p/list/1', 'c'),
      ],
    },
  ],
  typedCollision: [
    {
      schema: form({
        type: ['object', 'array'],
        properties: { '0': string, '*': string },
        prefixItems: [{ ...string, controls: { derived: '"d"' } }, string],
        items: { ...string, controls: { derived: '"tail"' } },
        if: { type: 'object', minProperties: 1 },
        then: { type: 'object' },
        else: { type: 'array' },
      }),
      operations: [
        load({ p: { '0': 'key', '*': 'star' } }),
        write('/p', ['a', 'b', 'c']),
      ],
    },
  ],
  replacement: [
    {
      schema: form({
        type: 'object',
        if: { minProperties: 1 },
        then: { type: 'object', title: 'On' },
        else: { type: 'object', title: 'Off' },
        allOf: [
          {
            controls: { active: '../sw === false' },
            properties: { c: string },
          },
          {
            controls: { active: '../sw === true' },
            properties: { c: { type: 'number' } },
          },
        ],
      }),
      operations: [load({ p: { c: 'held' }, sw: false }), write('/sw', true)],
    },
  ],
  terminalFragment: [
    {
      schema: form({
        ...p,
        options: { terminal: true },
        allOf: [{ controls: { derived: '"fragment"' }, properties: { a: string } }],
      }),
      operations: [load({ p: { a: 'stored' } })],
    },
  ],
  opaque: [
    {
      schema: form({
        ...p,
        options: { terminal: true },
        properties: {
          keep: string,
          a: { ...string, controls: { derived: '"v"' } },
          list: {
            type: 'array',
            prefixItems: [
              { ...string, controls: { derived: '"v"' } },
              { type: 'null' },
            ],
          },
        },
      }),
      operations: [load({ p: { keep: 'x', a: 'k', list: ['k', null] } })],
    },
  ],
  ancestor: [
    {
      schema: {
        type: 'object',
        properties: {
          q: {
            type: 'object',
            properties: { p },
            controls: { derived: 'undefined' },
          },
        },
      },
      hosts: ['/q/p'],
      operations: [load({ q: { p: { a: 'k' } } }), write('/q/p', { a: 'v' })],
    },
  ],
  existingLeaf: [{
    schema: form(p),
    operations: [load({ p: { a: 'held' } }), write('/p/a', 'changed'), write('/p/a', undefined)],
  }],
  routes: [
    { schema: form(p), operations: [load({ p: { a: 'k' } })] },
    { schema: form(p), operations: [start, write('/p', { a: 'k' })] },
    { schema: form(p), operations: [start, write('/p/a', 'k')] },
  ],
};

interface Expected {
  /** Selected accepted types by operation and host. */
  types: string[][];
  /** Whole-host predicate view at the settled boundary. */
  inputs: Value[];
}

/** Paper readings of the static address filter, independent of either implementation. */
export const expected: Record<string, Expected[]> = {
  H1: [{ types: [['null']], inputs: [{}] }],
  H2: [{ types: [['null'], ['null']], inputs: [{}, {}] }],
  H3: [{ types: [['null'], ['null']], inputs: [{}, {}] }],
  H4: [
    {
      types: Array.from({ length: 4 }, () => ['null']),
      inputs: [{}, {}, {}, {}],
    },
  ],
  H5: [
    {
      types: Array.from({ length: 4 }, () => ['null']),
      inputs: [{}, {}, {}, {}],
    },
    {
      types: Array.from({ length: 5 }, () => ['null']),
      inputs: [{}, {}, {}, {}, {}],
    },
  ],
  H6: [
    {
      types: Array.from({ length: 5 }, () => ['null']),
      inputs: [{}, {}, {}, {}, {}],
    },
  ],
  H7: [{ types: [['null'], ['object']], inputs: [null, { a: 'k' }] }],
  H8: [{ types: [['null']], inputs: [{}] }],
  H9: [
    {
      types: Array.from({ length: 5 }, () => ['null', 'null']),
      inputs: [{}, {}, {}, {}, {}],
    },
  ],
  H10: [0, 1].map(() => ({
    types: Array.from({ length: 3 }, () => ['object|null']),
    inputs: [{ keep: 'x' }, { keep: 'x' }, { keep: 'x' }],
  })),
  H11: [
    {
      types: [['null'], ['null'], ['object'], ['null']],
      inputs: [{}, {}, { b: 'b' }, {}],
    },
  ],
  H12: [{ types: [['null'], ['null']], inputs: [undefined, undefined] }],
  saved: [{ types: [['object']], inputs: [{ keep: 'x' }] }],
  reference: [
    { types: [['null'], ['object']], inputs: [{}, { b: 'b' }] },
    { types: [['null']], inputs: [{}] },
  ],
  positions: [
    {
      types: [['object'], ['object']],
      inputs: [
        { bag: { '0': 'object' }, list: [undefined, 'b'] },
        { bag: { '0': 'object' }, list: [undefined, 'c'] },
      ],
    },
  ],
  typedCollision: [
    {
      types: [['object'], ['array']],
      inputs: [{ '0': 'key', '*': 'star' }, [undefined, 'b', undefined]],
    },
  ],
  replacement: [
    { types: [['object'], ['object']], inputs: [{ c: 'held' }, {}] },
  ],
  terminalFragment: [{ types: [['null']], inputs: [{}] }],
  opaque: [
    { types: [['object']], inputs: [{ keep: 'x', list: [undefined, null] }] },
  ],
  ancestor: [
    {
      types: [['null'], ['null']],
      inputs: [undefined, undefined],
    },
  ],
  existingLeaf: [{ types: [['object'], ['object'], ['null']], inputs: [{ a: 'held' }, { a: 'changed' }, {}] }],
  routes: [
    { types: [['object']], inputs: [{ a: 'k' }] },
    { types: [['null'], ['object']], inputs: [{}, { a: 'k' }] },
    { types: [['null'], ['object']], inputs: [{}, { a: 'k' }] },
  ],
};
