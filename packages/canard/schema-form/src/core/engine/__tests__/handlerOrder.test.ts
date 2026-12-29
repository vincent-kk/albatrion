import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const REFERENCE = { $ref: '#/$defs/base' };

/**
 * Open a form whose field or list items are declared by a `$ref` and beside it, and record the values its handlers see.
 * @param build - Gets a declaration with a handler that records its value.
 * @param value - The value of `field`.
 * @returns The observed values in the order the handlers were asked.
 */
function listCalls(
  build: (handled: object) => { $defs: object; field: object },
  value: unknown,
): unknown[] {
  const calls: unknown[] = [];
  const inject = (seen: unknown) => {
    calls.push(seen);
    return {};
  };
  const { $defs, field } = build({ type: ['number', 'string'], controls: { inject } });
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', $defs, properties: { field } } as AuthoredSchema,
    defaultValue: { field: value } as never,
  });
  return calls;
}

it('asks the handlers of one row before those of the next when a target and its place declare them', () => {
  const calls = listCalls(
    (handled) => ({
      $defs: { base: { type: 'object', properties: { e: handled } } },
      field: {
        type: 'array',
        items: { ...REFERENCE, properties: { f: handled } },
      },
    }),
    [
      { e: 1, f: 2 },
      { e: 11, f: 12 },
    ],
  ) as number[];
  expect(calls.map((seen) => Math.floor(seen / 10))).toEqual([0, 0, 1, 1]);
});

/** Declare names that all have a handler. */
const declare = (handled: object, ...names: string[]) => ({
  properties: Object.fromEntries(names.map((name) => [name, handled])),
});

it('asks by the place of a name in its own properties, and the target of a reference before its place', () => {
  const calls = listCalls(
    (handled) => ({
      $defs: { base: { type: 'object', ...declare(handled, 'a', 'b') } },
      field: { ...REFERENCE, ...declare(handled, 'c', 'd') },
    }),
    { a: 'a', b: 'b', c: 'c', d: 'd' },
  );
  expect(calls).toEqual(['a', 'c', 'b', 'd']);
});

it('asks the innermost target of a chain first, whatever the key order', () => {
  const calls = listCalls(
    (handled) => ({
      $defs: {
        inner: { type: 'object', ...declare(handled, 'a') },
        base: { ...declare(handled, 'b'), $ref: '#/$defs/inner' },
      },
      field: { ...declare(handled, 'c'), ...REFERENCE },
    }),
    { c: 'c', b: 'b', a: 'a' },
  );
  expect(calls).toEqual(['a', 'b', 'c']);
});

it('asks the fragments of a target before those of its place, name by name', () => {
  const calls = listCalls(
    (handled) => ({
      $defs: {
        base: { type: 'object', allOf: [declare(handled, 'a', 'b')] },
      },
      field: { ...REFERENCE, allOf: [declare(handled, 'c', 'd')] },
    }),
    { a: 'a', b: 'b', c: 'c', d: 'd' },
  );
  expect(calls).toEqual(['a', 'c', 'b', 'd']);
});

it('orders the handlers below two objects by the places of the objects', () => {
  const calls = listCalls(
    (handled) => ({
      $defs: {
        base: {
          type: 'object',
          properties: { left: { type: 'object', ...declare(handled, 'a') } },
        },
      },
      field: {
        ...REFERENCE,
        properties: { right: { type: 'object', ...declare(handled, 'b') } },
      },
    }),
    { left: { a: 'a' }, right: { b: 'b' } },
  );
  expect(calls).toEqual(['a', 'b']);
});

it.each([
  ['a property', (below: object) => ({ ...below, controls: { active: '../go === 1' } }), (below: object) => below],
  ['a list', (below: object) => ({ type: 'array', items: below }), (below: object) => [below]],
])('orders the names below a recursion through %s the same at every depth', (_, hold, fill) => {
  const number = { type: 'number' };
  const calls = listCalls(
    (handled) => ({
      $defs: {
        base: {
          type: 'object',
          properties: {
            go: number,
            a: { type: ['number', 'string'] },
            b: handled,
            next: hold({ ...REFERENCE, properties: { b: {}, go: number, a: handled } }),
          },
        },
      },
      field: REFERENCE,
    }),
    [4, 3, 2, 1].reduce<object>(
      (below, depth) => ({ go: 1, a: `a${depth}`, b: `b${depth}`, next: fill(below) }),
      { go: 0, a: 'a5', b: 'b5' },
    ),
  );
  expect(calls).toEqual(['b1', 'b2', 'a2', 'b3', 'a3', 'b4', 'a4', 'b5', 'a5']);
});

it('lets the place write last when both sides write one address', () => {
  const number = { type: 'number' };
  const write = (value: number) => ({
    ...number,
    controls: { inject: () => ({ '/out': value }) },
  });
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: { base: { type: 'object', properties: { e: write(1) } } },
      properties: {
        out: number,
        field: { ...REFERENCE, properties: { f: write(2) } },
      },
    } as AuthoredSchema,
    defaultValue: { field: { e: 5, f: 6 } } as never,
  });
  expect(root.outputValue).toEqual({ out: 2, field: { e: 5, f: 6 } });
});

it('reports handlers that throw by the rank of their declaration, then by address', () => {
  const inject = () => {
    throw new Error('refused');
  };
  const failing = { type: 'number', controls: { inject } };
  const reported: unknown[] = [];
  const open = () =>
    nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        $defs: { base: { type: 'object', ...declare(failing, 'b', 'd') } },
        properties: { field: { ...REFERENCE, ...declare(failing, 'c', 'a') } },
      } as AuthoredSchema,
      defaultValue: { field: { a: 1, b: 1, c: 1, d: 1 } } as never,
      errorReporter: {
        hasConsumer: () => true,
        report: ({ path }) => reported.push(path),
      },
    });
  expect(open).toThrow('Multiple dispatch errors');
  expect(reported.filter(Boolean)).toEqual(['/field/b', '/field/c', '/field/a', '/field/d']);
});
