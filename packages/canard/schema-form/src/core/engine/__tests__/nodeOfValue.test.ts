import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

type Schema = Record<string, unknown>;

const number = { type: 'number' };
const string = { type: 'string' };
const rows = { items: number };
const names = { properties: { e: number } };
const when = (active: string, piece: Schema): Schema => ({ ...piece, controls: { active } });

/** Open a form with a field `k`. */
const openForm = (form: Schema, value: object) => {
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', ...form } as AuthoredSchema,
    defaultValue: value,
  }) as FieldNode;
  const write = (path: string, next: unknown) => root.find(path)!.setValue(next as never);
  return { root, write, read: () => root.find('/k')! };
};

/** Open a form whose field `k` has some pieces. */
const open = (pieces: readonly Schema[], value: object) =>
  openForm({ properties: { a: number, b: number, k: { allOf: pieces } } }, value);

/** What a field shows: its type, the names of its children and the type of its schema. */
const show = ({ type, children, jsonSchema }: FieldNode) => [
  type,
  (children ?? []).map(({ name }) => name).join(),
  typeof jsonSchema === 'object' && jsonSchema.type,
];

describe('the node of a field with rows and names', () => {
  it.each<[string, readonly Schema[]]>([
    ['rows first', [rows, names]],
    ['names first', [names, rows]],
    ['names under a condition first', [when('/b === 1', names), rows]],
    ['rows under a condition first', [when('/b === 1', rows), names]],
  ])('is the one of its value and shows its schema, %s', (_, pieces) => {
    const { read, write } = open(pieces, { b: 1, k: [7, 8] });
    expect(show(read())).toEqual(['array', '0,1', 'array']);
    write('/k', { e: 1 });
    expect(show(read())).toEqual(['object', 'e', 'object']);
    write('/k', [9]);
    expect(show(read())).toEqual(['array', '0', 'array']);
  });

  it('has the inputs of the names while there is no value', () => {
    expect(show(open([rows, names], {}).read())).toEqual(['object', 'e', 'object']);
  });

  it.each<[string, readonly Schema[], string]>([
    ['the first', [rows, names], 'array'],
    ['the first', [names, rows], 'object'],
    ['the one without a condition', [when('/b === 1', names), rows], 'array'],
    ['the one without a condition', [when('/b === 1', rows), names], 'object'],
  ])('is that of %s declaration for a value without children', (_, pieces, type) => {
    expect(open(pieces, { b: 1, k: null }).read().type).toBe(type);
  });

  it.each([[[rows, names]], [[names, rows]]])(
    'has the inputs of the names while a type takes the value away',
    (pieces) => {
      const { read, write } = open(
        [...pieces, when('/b === 1', { type: ['array', 'object', 'null'] })],
        { b: 0, k: 5 },
      );
      write('/b', 1);
      expect(show(read()).slice(0, 2)).toEqual(['object', 'e']);
    },
  );

  it('stays the same while a row brings names of its own', () => {
    const { root, write, read } = open(
      [when("/k/0 === 'x'", { properties: { e: string } }), { items: string }],
      { k: ['a'] },
    );
    const [list, row] = [read(), root.find('/k/0')];
    write('/k/0', 'x');
    expect(read()).toBe(list);
    expect(root.find('/k/0')).toBe(row);
    expect(list.type).toBe('array');
    write('/k/0', 'xy');
    expect(root.outputValue).toEqual({ k: ['xy'] });
  });
});

describe('the node of a field whose rows or names a type hides', () => {
  it('is that of the type', () => {
    const { read, write } = openForm(
      {
        properties: { a: number, b: number },
        allOf: [
          when('/b === 1', { properties: { k: names } }),
          when('/a === 1', { properties: { k: number } }),
        ],
      },
      { a: 0, b: 1, k: { e: 1 } },
    );
    expect(show(read())).toEqual(['object', 'e', 'object']);
    write('/a', 1);
    expect(show(read())).toEqual(['number', '', 'number']);
    write('/a', 0);
    expect(show(read())).toEqual(['object', 'e', 'object']);
  });

  it('is that of the declaration without a condition while the type takes no value of either', () => {
    const { read } = open(
      [when('/b === 1', rows), { ...names, allOf: [when('/a === 1', { type: 'null' })] }],
      { a: 1, b: 1, k: [7] },
    );
    expect(read().type).toBe('object');
  });

  it('knows the names that a type hides whenever they apply', () => {
    const { root, write } = open(
      [when('/a === 1', { type: 'array', properties: { x: number } }), { properties: { z: number } }],
      { a: 1, k: { x: 2, y: 3 } },
    );
    expect(root.outputValue).toEqual({ a: 1 });
    write('/a', 0);
    expect(root.outputValue).toEqual({ a: 0, k: { y: 3 } });
  });
});
