import { describe, expect, it } from 'vitest';

import { isPlainObject } from '@winglet/common-utils/filter';

import type { FieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, applyInput, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;

/** An object whose structure follows its own values. A form is served with conditions or with handlers, not with both. */
const conditional = () => ({
  type: 'object',
  properties: {
    on: number,
    next: { ...number, controls: { derived: '../on + 1' } },
    p: { ...number, default: 5, controls: { active: '../on === 1' } },
    inner: {
      type: 'object',
      controls: { active: '../on !== 3' },
      properties: { x: number, y: { ...number, default: 2 } },
    },
  },
  allOf: [
    {
      controls: { active: './on === 2' },
      properties: { q: { ...number, default: 8 } },
    },
  ],
});
/**
 * Declare an object whose handler writes beside itself, below itself and into a list.
 * @param requests - Gains the observed value of every handler call.
 * @returns The schema of the object.
 */
const reacting = (requests: unknown[]) => ({
  type: 'object',
  properties: {
    on: {
      ...number,
      controls: {
        inject: (value: unknown) => {
          requests.push(value);
          return value === undefined
            ? undefined
            : { '../note': value, '../inner/x': value, '../list': [value, 1] };
        },
      },
    },
    note: number,
    next: { ...number, controls: { derived: '../note + 1' } },
    inner: {
      type: 'object',
      properties: { x: number, y: { ...number, default: 2 } },
    },
    list: { type: 'array', items: number },
  },
});

/** Read an empty object as no value. A list position tells the two apart and a property does not, whatever its structure. */
const readEmptyAsNone = (value: unknown) =>
  isPlainObject(value) && Object.keys(value).length === 0 ? undefined : value;

/** Read the live fields below an address, with addresses relative to it. */
const readLive = (root: FieldNode, address: string) => {
  const live: Record<string, unknown> = {};
  const visit = (node: FieldNode): void => {
    const relative = node.path.slice(address.length);
    live[relative] = relative ? node.value : readEmptyAsNone(node.value);
    node.children?.forEach(visit);
  };
  visit(root.find(address)!);
  return live;
};

/**
 * Replay inputs below one address of a form.
 * @param declare - Declares the object.
 * @param form - Wraps the object schema.
 * @param initial - Data of the form.
 * @param address - Where the object sits.
 * @param inputs - Writes, addressed from the object.
 * @returns After every input: the object's output, live fields with values, and new handler calls.
 */
function observe(
  declare: (requests: unknown[]) => object,
  form: (item: object) => AuthoredSchema,
  initial: unknown,
  address: string,
  inputs: readonly (readonly [string, unknown])[],
) {
  const requests: unknown[] = [];
  const { root } = replayInputs(form(declare(requests)), initial, []);
  const read = () => ({
    output: readEmptyAsNone(root.find(address)!.outputValue),
    live: readLive(root, address),
    requests: requests.splice(0),
  });
  return [
    read(),
    ...inputs.map(([path, value]) => {
      applyInput(root, { set: [address + path, value] } satisfies Input);
      return read();
    }),
  ];
}

describe('a write below an array item', () => {
  it.each<
    [
      string,
      (requests: unknown[]) => object,
      unknown,
      (readonly [string, unknown])[],
    ]
  >([
    [
      'a condition opens and closes a field',
      conditional,
      { on: 0 },
      [
        ['/on', 1],
        ['/p', 6],
        ['/on', 0],
        ['/on', 1],
      ],
    ],
    [
      'a fragment applies and stops',
      conditional,
      { on: 0, q: 4 },
      [
        ['/on', 2],
        ['/q', 9],
        ['/on', 0],
        ['/on', 2],
      ],
    ],
    [
      'a container closes and returns',
      conditional,
      { on: 0, inner: { x: 1 } },
      [
        ['/on', 3],
        ['/on', 0],
        ['/inner', { x: 7 }],
        ['/inner', undefined],
      ],
    ],
    [
      'the whole object is written',
      conditional,
      { on: 1, p: 7 },
      [
        ['', { on: 0, p: 3 }],
        ['/on', 1],
        ['', { on: 2 }],
        ['', { on: 1, inner: {} }],
      ],
    ],
    [
      'the object is cleared and grows again',
      conditional,
      { on: 1 },
      [
        ['', undefined],
        ['/inner/x', 4],
        ['/on', 2],
        ['', {}],
      ],
    ],
    [
      'a handler fills it',
      reacting,
      {},
      [
        ['/on', 1],
        ['/inner', undefined],
        ['/on', 2],
        ['/list/0', 7],
        ['/on', 2],
      ],
    ],
    [
      'a handler answers whole writes',
      reacting,
      { on: 1, note: 9 },
      [
        ['', { on: 1 }],
        ['', { on: 4, note: 5 }],
        ['', undefined],
        ['/on', 4],
      ],
    ],
  ])('follows the rules of an object: %s', (_title, declare, data, inputs) => {
    const asProperty = observe(
      declare,
      (item) =>
        ({ type: 'object', properties: { row: item } }) as AuthoredSchema,
      { row: data },
      '/row',
      inputs,
    );
    const asItem = observe(
      declare,
      (items) =>
        ({
          type: 'object',
          properties: { rows: { type: 'array', items } },
        }) as AuthoredSchema,
      { rows: [data] },
      '/rows/0',
      inputs,
    );
    expect(asItem).toEqual(asProperty);
    expect(
      new Set(asItem.map((reading) => JSON.stringify(reading))).size,
    ).toBeGreaterThan(2);
  });
});
