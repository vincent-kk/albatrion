import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { blueprint } from '@/schema-form/core/engine/processes/compile';
import { isArrayNode } from '@/schema-form/core/surface';

import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';

const number = { type: 'number' };
const property = { properties: { e: { $ref: '#/$defs/A' } } };
const first = { controls: { active: './g === 1' } };
const second = { controls: { active: './g !== 1' } };
const active = { controls: { active: '../x === 1' } };
const child = { ...number, ...active };
const schema = (allOf: object[], c = child) =>
  ({
    type: 'object',
    properties: { g: number },
    allOf,
    $defs: { A: { type: 'object', properties: { x: number, c } } },
  }) as AuthoredSchema;

function countGates(input: AuthoredSchema) {
  const compiled = compileGraph(buildGraphInput(blueprint(input)));
  if (typeof compiled === 'string') throw new Error(compiled);
  return compiled.graph.boundGates?.size;
}

const pair = [
  { ...first, ...property },
  { ...second, ...property },
];

it('keeps the child active while only the second referring fragment applies', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: schema(pair),
    defaultValue: { g: 0, e: { x: 1, c: 4 } } as never,
  });
  for (const g of [1, 0]) {
    expect(root.outputValue).toEqual({ g: 1 - g, e: { x: 1, c: 4 } });
    root.find('/g')!.setValue(g);
  }
  expect(root.find('/e/c')?.value).toBe(4);
});

it('binds a condition once at the place it reads, however many ways lead there', () => {
  const nested = {
    ...active,
    type: 'object',
    properties: { x: number, c: child },
  };
  // The two references, the condition of `c` and the one of the field in it.
  expect(countGates(schema(pair, nested))).toBe(4);
  expect(countGates(schema([{ ...first, allOf: [property, property] }]))).toBe(
    2,
  );
});

/** A definition whose piece asks the context, brought by pieces of the root and by a recursion. */
const open = (
  isOpen: (v: number) => boolean,
  { ways, next, p }: { ways: string[]; next: object; p: object },
) =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: number, b: number },
      allOf: ways.map((way) => ({
        controls: { active: `./${way} === 1` },
        properties: { p: { $ref: '#/$defs/D' } },
      })),
      $defs: {
        D: {
          type: ['object', 'null'],
          properties: { v: number, ...next },
          allOf: [
            {
              controls: { active: '@.isOpen(./v)' },
              properties: { w: { ...number, default: 5 } },
            },
          ],
        },
      },
    } as AuthoredSchema,
    defaultValue: { a: 1, b: 1, p } as never,
    context: { isOpen },
  });

it.each([
  ['one level', {}, { v: 1 }, { v: 1, w: 5 }],
  [
    'a recursion',
    { n: { $ref: '#/$defs/D', controls: { active: '../v === 1' } } },
    { v: 1, n: { v: 2 } },
    { v: 1, n: { v: 2, w: 5 }, w: 5 },
  ],
])(
  'asks a condition once while any way to it holds, and ends with the last way: %s',
  (_, next, p, shown) => {
    const [once, twice] = [['b'], ['a', 'b']].map((ways) => {
      const isOpen = vi.fn((v: number) => v > 0);
      const root = open(isOpen, { ways, next, p });
      const counts = [isOpen.mock.calls.length];
      const write = (path: string, value: number) => {
        isOpen.mockClear();
        root.find(path)!.setValue(value);
        counts.push(isOpen.mock.calls.length);
      };
      expect(root.outputValue).toEqual({ a: 1, b: 1, p: shown });
      // One way ends while the other holds: nothing is asked and nothing changes.
      write('/a', 0);
      expect(root.outputValue).toEqual({ a: 0, b: 1, p: shown });
      // The last way ends, and what it applied ends with it.
      write('/b', 0);
      expect(root.find('/p/w')).toBeNull();
      write('/b', 1);
      expect(root.outputValue).toEqual({ a: 0, b: 1, p: shown });
      return counts;
    });
    expect(twice).toEqual(once);
    expect(twice.slice(1, 3)).toEqual([0, 0]);
  },
);

/** A definition that recurs through a property and a list in each of k pieces. */
const recurring = (pieces: number, more: object = {}): AuthoredSchema => {
  const indices = Array.from({ length: pieces }, (_, index) => index);
  const next = { $ref: '#/$defs/N', ...more };
  return {
    type: 'object',
    properties: { top: { $ref: '#/$defs/N' } },
    $defs: {
      N: {
        type: ['object', 'null'],
        properties: { v: number },
        allOf: indices.map((index) => ({
          controls: { active: `@.isOpen(${index})` },
          properties: { next, rows: { type: 'array', items: next } },
        })),
      },
    },
  } as AuthoredSchema;
};

it.each([
  ['alone', {}],
  ['with a title beside it', { title: 'level' }],
])(
  'grows with the pieces that bring a recursion, a level and a row alike: a reference %s',
  (_, more) => {
    const [two, four, eight] = [2, 4, 8].map((pieces) => {
      const jsonSchema = recurring(pieces, more);
      const compiled = compileGraph(buildGraphInput(blueprint(jsonSchema)));
      if (typeof compiled === 'string') throw new Error(compiled);
      const isOpen = vi.fn((index: number) => index === 0);
      const root = nodeFromJSONSchema({
        jsonSchema,
        defaultValue: { top: { v: 1, next: null } } as never,
        context: { isOpen },
      });
      isOpen.mockClear();
      const rows = root.find('/top/rows')!;
      if (!isArrayNode(rows)) throw new Error('Expected a list');
      rows.push({ v: 2, next: null } as never);
      const evaluations = isOpen.mock.calls.length;
      const sizes = [...compiled.facts.keys()].map(({ count }) => count);
      return [sizes.reduce((sum, size) => sum + size, 0), evaluations];
    });
    // Twice as many pieces add at most twice as many occurrences and evaluations.
    expect(eight[0] - four[0]).toBeLessThanOrEqual(2 * (four[0] - two[0]));
    expect([four[1], eight[1]]).toEqual([2 * two[1], 4 * two[1]]);
  },
);
