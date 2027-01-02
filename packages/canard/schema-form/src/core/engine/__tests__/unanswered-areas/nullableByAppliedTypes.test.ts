import { expect, it } from 'vitest';

import type { FieldNode } from '@/schema-form/core/surface';

import { playForm } from './fixtures/playForm';

const number = { type: 'number' };
/** Holds while `s` is 1, asked from the field itself or from a definition. */
const isOn = { active: '/s === 1' };
/** The same condition on a piece of the form. */
const piece = (properties: object, more: object = {}) => ({
  controls: { active: './s === 1' },
  properties,
  ...more,
});

/** What tells of null at a field, and what has to stay while that changes. */
const readField = (node: FieldNode) => {
  const { nullable, type } = node.jsonSchema as { nullable?: boolean; type?: unknown };
  return {
    isNullable: node.isNullable,
    showsNull: nullable ?? [type].flat().includes('null'),
    fixed: [node.type, node.strategy, node.schemaType],
  };
};

/** Open a form with `s` at 0, turn it on, off and on again, and read one field after each. */
const play = (
  schema: Record<string, unknown>,
  value: Record<string, unknown>,
  path = '/p',
) => {
  const fields: ReturnType<typeof readField>[] = [];
  const nodes: FieldNode[] = [];
  const result = playForm(
    {
      name: 'null of a field',
      schema: { type: 'object', ...schema, properties: { s: number, ...(schema.properties as object) } },
      initial: { s: 0, ...value },
      steps: [{ set: ['s', 1] }, { set: ['s', 0] }, { set: ['s', 1] }],
    },
    undefined,
    (root) => {
      const node = root.find(path)!;
      nodes.push(node);
      fields.push(readField(node));
    },
  );
  if (typeof result === 'string') throw new Error(result);
  return { fields, result, isOneNode: nodes.every((node) => node === nodes[0]) };
};

/** The declarations that give a field null, with the piece that takes it away. */
const FIELDS = [
  { wide: { type: ['number', 'null'] }, narrow: number },
  { wide: { type: 'number', nullable: true }, narrow: number },
  { wide: { type: ['number', 'string', 'null'] }, narrow: { type: ['number', 'string'] } },
  { wide: { type: ['object', 'null'], properties: { a: number } }, narrow: { type: 'object' } },
  { wide: { type: ['array', 'null'], items: number }, narrow: { type: 'array' } },
  { wide: { enum: [1, 2] }, narrow: number },
  { wide: { const: 1 }, narrow: number },
  { wide: { properties: { a: number } }, narrow: { type: 'object' } },
  { wide: { items: number }, narrow: { type: 'array' } },
];

it.each(
  FIELDS.flatMap((field) => [
    { ...field, order: 'before', allOf: [{ properties: { p: field.wide } }, piece({ p: field.narrow })] },
    { ...field, order: 'after', allOf: [piece({ p: field.narrow }), { properties: { p: field.wide } }] },
  ]),
)('lets $wide $order the piece $narrow allow null only while the piece is off', ({ wide, allOf }) => {
  const { fields, result, isOneNode } = play({ allOf }, { p: null });
  expect(isOneNode).toBe(true);
  expect(fields.map(({ isNullable }) => isNullable)).toEqual([true, false, true, false]);
  expect(fields.map(({ fixed }) => fixed)).toEqual(Array(4).fill(fields[0].fixed));
  const isWritten = 'nullable' in wide || [(wide as { type?: unknown }).type].flat().includes('null');
  expect(fields.map(({ showsNull }) => showsNull)).toEqual([isWritten, false, isWritten, false]);
  expect(result.map(({ output }) => output)).toEqual([{ s: 0, p: null }, { s: 1 }, { s: 0, p: null }, { s: 1 }]);
});

const wide = { type: ['number', 'null'] };
const narrowed = { ...wide, allOf: [{ ...number, controls: isOn }] };

it.each<[string, Record<string, unknown>, Record<string, unknown>, string?]>([
  ['a piece of the field', { properties: { p: narrowed } }, { p: null }],
  ['a piece of an inferred field', { properties: { p: { enum: [1, 2], allOf: narrowed.allOf } } }, { p: null }],
  ['the target of a reference', { properties: { p: { $ref: '#/$defs/d' } }, $defs: { d: narrowed } }, { p: null }],
  ['a piece that refers to a type', { properties: { p: wide }, allOf: [piece({ p: { $ref: '#/$defs/d' } })], $defs: { d: number } }, { p: null }],
  ['the branch of a tag', {
    controls: { discriminator: 's' },
    properties: { p: wide },
    oneOf: [{ properties: { s: { const: 0 } } }, { properties: { s: { const: 1 }, p: number } }],
  }, { p: null }],
  ['then', { properties: { p: wide }, if: { properties: { s: { const: 1 } }, required: ['s'] }, then: { properties: { p: number } } }, { p: null }],
  ['else', { properties: { p: wide }, if: { properties: { s: { const: 0 } }, required: ['s'] }, then: {}, else: { properties: { p: number } } }, { p: null }],
  ['a piece inside a piece', { properties: { p: wide }, allOf: [piece({}, { allOf: [{ properties: { p: number } }] })] }, { p: null }],
  ['a piece of a row', { properties: { l: { type: 'array', items: narrowed } } }, { l: [null, 1] }, '/l/0'],
  ['a piece of a place in a tuple', { properties: { l: { type: 'array', prefixItems: [narrowed] } } }, { l: [null] }, '/l/0'],
  ['a level of a recursion', {
    properties: { p: { $ref: '#/$defs/n' } },
    $defs: { n: { type: 'object', properties: { v: narrowed, next: { type: 'array', items: { $ref: '#/$defs/n' } } } } },
  }, { p: { v: 1, next: [{ v: null }] } }, '/p/next/0/v'],
])('lets %s take null away and give it back', (_, schema, value, path) => {
  const { fields, isOneNode } = play(schema, value, path);
  expect(isOneNode).toBe(true);
  expect(fields.map(({ isNullable }) => isNullable)).toEqual([true, false, true, false]);
  expect(fields.map(({ showsNull }) => showsNull).filter((_, at) => at % 2)).toEqual([false, false]);
  expect(fields.map(({ fixed }) => fixed)).toEqual(Array(4).fill(fields[0].fixed));
});

it.each([
  { order: 'before', at: 0 },
  { order: 'after', at: 1 },
])('allows no null while the types are in conflict, the wide one $order the other', ({ at }) => {
  const other = piece({ p: { type: 'string' } });
  const allOf = at ? [other, { properties: { p: wide } }] : [{ properties: { p: wide } }, other];
  const { fields } = play({ allOf }, { p: null });
  expect(fields.map(({ isNullable }) => isNullable)).toEqual([true, false, true, false]);
  expect(fields.map(({ showsNull }) => showsNull)).toEqual([true, false, true, false]);
});

it('keeps null while the types that apply leave nothing else', () => {
  const { fields } = play({ properties: { p: wide }, allOf: [piece({ p: { type: 'null' } })] }, { p: null });
  expect(fields.map(({ isNullable }) => isNullable)).toEqual([true, true, true, true]);
});

it('gives a field one row for the same types, whatever is written meanwhile', () => {
  const rows: unknown[] = [];
  const read = (root: FieldNode) => {
    rows.push(['/p', '/q'].map((path) => (root.find(path) as unknown as { blueprintNode: object }).blueprintNode));
  };
  const definition = { $ref: '#/$defs/d' };
  const result = playForm({
    name: 'one row',
    schema: { type: 'object', properties: { s: number, p: definition, q: definition }, $defs: { d: narrowed } },
    initial: { s: 1, p: 1, q: 2 },
    steps: [{ set: ['p', 3] }, { set: ['s', 0] }, { set: ['s', 1] }],
  }, undefined, read);
  if (typeof result === 'string') throw new Error(result);
  const [first, written, open, again] = rows as object[][];
  expect(written[0]).toBe(first[0]);
  expect(again[0]).toBe(first[0]);
  expect(first[1]).toBe(first[0]);
  expect(open[0]).not.toBe(first[0]);
});
