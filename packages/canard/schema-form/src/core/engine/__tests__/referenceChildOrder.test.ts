import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, isObjectNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const NUMBER = { type: 'number' };

/** Declare numbers by name, one letter each, and other fields after them. */
const declare = (names: string, others: object = {}) => ({
  properties: {
    ...Object.fromEntries([...names].map((name) => [name, NUMBER])),
    ...others,
  },
});

/** Refer to a definition. */
const refer = (name: string) => ({ $ref: '#/$defs/' + name });

/** Give a value to every number named, in an order that is not the one of any form here. */
const give = (names: string) =>
  Object.fromEntries([...names].reverse().map((name) => [name, 1]));

/** Open a form with one field. */
function open($defs: object, field: object, value: unknown): FieldNode {
  return nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs,
      properties: { field },
    } as AuthoredSchema,
    defaultValue: { field: value } as never,
  }) as FieldNode;
}

/** Read the names of the children at an address, in their order. */
const listNames = (root: FieldNode, path = '/field') => {
  const node = root.find(path)!;
  if (!isObjectNode(node)) throw new Error(path + ' is no object');
  return node.children!.map(({ name }) => name).join('');
};

// Handlers are asked in another order: see handlerOrder.test.ts.
it.each([
  ['e', undefined, 'f', 'ef'],
  ['ab', undefined, 'cd', 'abcd'],
  ['ab', undefined, 'bc', 'abc'],
  ['a', 'b', 'c', 'abc'],
])(
  'lists the target of a reference before the fields its place adds: %s, %s, %s',
  (target, middle, place, expected) => {
    const $defs = {
      target: { type: 'object', ...declare(target) },
      middle: { ...declare(middle ?? ''), ...refer('target') },
    };
    const field = { ...declare(place), ...refer(middle ? 'middle' : 'target') };
    const root = open($defs, field, give(expected));
    expect(listNames(root)).toBe(expected);
    expect(Object.keys(root.find('/field')!.outputValue as object).join('')).toBe(expected);
    const rows = open($defs, { type: 'array', items: field }, [give(expected), {}]);
    expect(listNames(rows, '/field/0')).toBe(expected);
    expect(listNames(rows, '/field/1')).toBe(expected);
  },
);

it('takes the fragments of the target with it and puts those of the place last', () => {
  const $defs = {
    target: { type: 'object', ...declare('a'), allOf: [declare('b')] },
  };
  const field = { ...refer('target'), ...declare('c'), allOf: [declare('d')] };
  expect(listNames(open($defs, field, {}))).toBe('abcd');
});

it('orders the fields of an object that both sides declare the same way', () => {
  const $defs = {
    target: { type: 'object', ...declare('a', { o: { type: 'object', ...declare('xy') } }) },
  };
  const field = {
    ...refer('target'),
    ...declare('', { o: { type: 'object', ...declare('z') }, c: NUMBER }),
  };
  const root = open($defs, field, { o: {} });
  expect(listNames(root)).toBe('aoc');
  expect(listNames(root, '/field/o')).toBe('xyz');
});

it('lists the virtual groups of the target first, after every property', () => {
  const group = (name: string, member: string) => ({
    options: { virtual: { [name]: { fields: [member] } } },
  });
  const $defs = { target: { type: 'object', ...declare('a'), ...group('T', 'a') } };
  const field = { ...refer('target'), ...declare('c'), ...group('P', 'c') };
  expect(listNames(open($defs, field, {}))).toBe('acTP');
});

it.each([
  ['its own items before a position of a fragment', declare('f'), [{ prefixItems: [declare('a')] }], 'fa'],
  ['its own position before the items of a fragment', undefined, [{ prefixItems: [declare('a')] }, { items: declare('f') }], 'af'],
  ['two fragments in their order', undefined, [{ items: declare('f') }, { prefixItems: [declare('a')] }], 'fa'],
])('lays out a row by %s, with and without a reference', (_, items, fragments, expected) => {
  const read = (allOf: object[]) => {
    const field = { type: 'array', ...(items && { items: { type: 'object', ...items } }), allOf };
    return listNames(open({ list: { type: 'array' } }, field, [{}]), '/field/0');
  };
  expect(read(fragments)).toBe(expected);
  expect(read([...fragments, refer('list')])).toBe(expected);
});

it('keeps the order without a reference', () => {
  const field = { type: 'object', ...declare('c'), allOf: [declare('a'), declare('b')] };
  expect(listNames(open({}, field, {}))).toBe('cab');
});

it('delivers the events of one input in the order of the fields', () => {
  const $defs = { target: { type: 'object', ...declare('ab') } };
  const root = open($defs, { ...refer('target'), ...declare('cd') }, give('abcd'));
  const seen: string[] = [];
  for (const name of 'dcba')
    root.find('/field/' + name)!.subscribe(() => seen.push(name));
  root.find('/field')!.setValue({ d: 2, c: 2, b: 2, a: 2 } as never);
  expect(seen).toEqual(['a', 'b', 'c', 'd']);
});

/** Show a field or a fragment while `on` is 1. */
const CONDITION = { controls: { active: '/on === 1' } };

/** Open a form whose `on` is a field of the root beside the object with the reference. */
const openWithCondition = (target: object, place: object, on: number) =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: { target: { type: 'object', ...target } },
      properties: { on: NUMBER, field: { ...refer('target'), ...place } },
    } as AuthoredSchema,
    defaultValue: { on, field: give('abcd') } as never,
  }) as FieldNode;

it('keeps the fields that stand when a fragment of the target turns on', () => {
  const target = { ...declare('a'), allOf: [{ ...CONDITION, ...declare('b') }] };
  const root = openWithCondition(target, declare('c'), 0);
  const read = () => {
    const node = root.find('/field')!;
    return isObjectNode(node) ? node.children! : [];
  };
  const before = read();
  expect(listNames(root)).toBe('ac');
  root.find('/on')!.setValue(1 as never);
  expect(listNames(root)).toBe('abc');
  expect([read()[0], read()[2]]).toEqual(before);
  expect(read()[0]).toBe(before[0]);
});

it('lists what hidden fields keep in the same order', () => {
  const hidden = { ...NUMBER, ...CONDITION };
  const properties = (names: string) => ({
    properties: Object.fromEntries([...names].map((name) => [name, hidden])),
  });
  const root = openWithCondition(properties('ab'), properties('cd'), 0);
  expect(root.inactiveValues.map(({ path }) => path)).toEqual(
    ['a', 'b', 'c', 'd'].map((name) => '/field/' + name),
  );
});
