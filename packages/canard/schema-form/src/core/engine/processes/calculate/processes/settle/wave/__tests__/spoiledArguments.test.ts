import { describe, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

/**
 * People write `sort`, `reverse` and `splice` in expressions. An expression that changes the list or object it reads
 * changes nothing anybody else gets, and nothing it compares with later.
 */
const number = { type: 'number' } as const;
const readFirst = (value: unknown): unknown => {
  const first: unknown = Reflect.get(Object(value), Array.isArray(value) ? 0 : 'k');
  return typeof first === 'object' ? readFirst(first) : first;
};

/** Open a form with a container, a handler on it, and two formulas that note what they get; the first one spoils it. */
const open = (box: object, value: object, spoiler: object) => {
  const seen = { spoiler: [], other: [], handler: [] } as Record<string, unknown[]>;
  const spoil = (given: object) => {
    seen.spoiler!.push(readFirst(given));
    write(given);
    return seen.spoiler!.length;
  };
  const note = (given: unknown) => seen.other!.push(readFirst(given));
  const inject = (given: unknown) => {
    seen.handler!.push(readFirst(given));
    return { '/copy': given };
  };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        box: { ...box, controls: { inject } },
        copy: box,
        spoiler,
        other: { ...number, controls: { derived: '@.note(/box)' } },
      },
    },
    defaultValue: { box: value },
    // A function of the context can have the name of a method that only reads.
    context: { find: spoil, note },
  } as unknown as Parameters<typeof nodeFromJSONSchema>[0]) as unknown as FieldNode;
  for (const each of Object.values(seen)) each.length = 0;
  return { root, seen };
};
/** Write 88 where `readFirst` reads. */
const write = (given: object): void => {
  const first = Array.isArray(given) ? 0 : 'k';
  const inner: unknown = Reflect.get(given, first);
  if (typeof inner === 'object' && inner !== null) return write(inner);
  if (Array.isArray(given)) given.sort();
  Reflect.set(given, first, 88);
};
const LIST = { type: 'array', items: number };
const OBJECT = { type: 'object', properties: { k: number, o: number } };
const ROWS = { type: 'array', items: OBJECT };
const OUTER = { type: 'object', properties: { k: LIST, o: number } };
const DERIVED = { ...number, controls: { derived: '@.find(/box)' } };

describe.each<[string, object, object, object, string, string]>([
  ['a formula that spoils a list', LIST, [1, 1], DERIVED, '/box/1', '/box/0'],
  ['a formula that spoils an object', OBJECT, { k: 1, o: 1 }, DERIVED, '/box/o', '/box/k'],
  ['a formula that spoils a row', ROWS, [{ k: 1 }, { k: 1 }], DERIVED, '/box/1/k', '/box/0/k'],
  ['a formula that spoils a list in an object', OUTER, { k: [1], o: 1 }, DERIVED, '/box/o', '/box/k/0'],
  [
    'a condition that spoils a flag\'s list',
    LIST,
    [1, 1],
    { ...number, controls: { visible: '@.find(/box) > 0' } },
    '/box/1',
    '/box/0',
  ],
])('%s', (_, box, value, spoiler, beside, first) => {
  it('leaves the field, the form, the other formula and the handler what the input made', () => {
    const { root, seen } = open(box, value, spoiler);
    root.find(beside)?.setValue(2);
    expect(seen.spoiler).toEqual([1]);
    expect(seen.other).toEqual([1]);
    expect(seen.handler).toEqual([1]);
    for (const path of ['/box', '/copy'])
      expect(readFirst(root.find(path)?.outputValue)).toBe(1);
  });

  it('lets everybody see an input that brings the value it wrote', () => {
    const { root, seen } = open(box, value, spoiler);
    root.find(beside)?.setValue(2);
    root.find(first)?.setValue(88);
    expect(seen.spoiler).toEqual([1, 88]);
    expect(seen.other).toEqual([1, 88]);
    expect(seen.handler).toEqual([1, 88]);
    expect(readFirst(root.find('/copy')?.outputValue)).toBe(88);
  });
});

it('gives the handler of a list the order it was written in, whatever a formula sorts', () => {
  const inject = vi.fn((_: unknown) => undefined);
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        l: { ...LIST, controls: { inject } },
        least: { ...number, controls: { derived: '((/l) || []).sort()[0]' } },
      },
    },
    defaultValue: { l: [3, 1, 2] },
  } as unknown as Parameters<typeof nodeFromJSONSchema>[0]);
  root.find('/l')?.setValue([9, 7, 8]);
  root.find('/l')?.setValue([7, 8, 9]);
  expect(inject.mock.calls.map(([value]) => value)).toEqual([
    [3, 1, 2],
    [9, 7, 8],
    [7, 8, 9],
  ]);
  expect(root.outputValue).toEqual({ l: [7, 8, 9], least: 7 });
});

it('gives an expression the context itself', () => {
  const context: Record<string, unknown> = { calls: 0 };
  context.count = function (this: object, given: unknown) {
    if (this !== context) throw new Error('Expected the context');
    return Number(given);
  };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: number, b: { ...number, controls: { derived: '@.count(/a)' } } },
    },
    defaultValue: { a: 1 },
    context,
  } as Parameters<typeof nodeFromJSONSchema>[0]);
  root.find('/a')?.setValue(3);
  expect(root.outputValue).toEqual({ a: 3, b: 3 });
});
