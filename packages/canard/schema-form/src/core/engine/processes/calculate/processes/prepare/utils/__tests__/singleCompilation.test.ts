import { afterEach, expect, it, vi } from 'vitest';

import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { blueprint } from '@/schema-form/core/engine/processes/compile';

import type { EdgeInput } from '../../../../structures/contract/types/graphInput';
import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';
import { compileRoot } from '../compileGraph/utils/compileRoot';
import * as graphs from '../compileGraph/utils/createGraph';
import { readAdmissionFeatures } from '../compileGraph/utils/readAdmissionFeatures';
import * as keys from '../compileGraph/utils/readAdmissionFeatures/readScanKey';

const number = { type: 'number' };
const ref = { $ref: '#/$defs/T' };
const object = (properties: object, $defs = {}) =>
  buildGraphInput(
    blueprint({ type: 'object', properties, $defs } as AuthoredSchema),
  );
/** Lists nested in lists, so that a form has more graphs than its own. */
const rows = (field: object) => ({
  type: 'array',
  items: { type: 'object', properties: { x: field } },
});
const gated = { ...number, controls: { active: '/on === 1' } };
const handler = { ...number, controls: { inject: () => undefined } };

afterEach(() => vi.restoreAllMocks());

it.each([
  ['no reaction', object({ on: number, r: rows(number) })],
  ['a condition', object({ on: number, r: rows(gated) })],
  ['a handler', object({ on: number, r: rows(handler) })],
  ['a reference', object({ on: number, r: rows(ref) }, { T: number })],
  ['a recursion', object({ r: rows(ref) }, { T: rows(ref) })],
])('builds every graph of a form with %s once', (_, input) => {
  const created = vi.spyOn(graphs, 'createGraph');
  const compiled = compileGraph(input);
  if (typeof compiled === 'string') throw new Error(compiled);
  expect(created).toHaveBeenCalledTimes(compiled.facts.size);
});

it.each([
  ['an object', { type: 'object', properties: { x: gated } }],
  ['a row', { type: 'array', items: gated }],
  ['a tuple', { type: 'array', prefixItems: [number, gated] }],
  ['a row of a row', rows(rows(gated))],
  ['a row that may be null', { ...rows(gated), type: ['array', 'null'] }],
  ['an object without a written type', { properties: { x: gated } }],
  [
    'an object only a fragment types',
    { allOf: [{ type: 'object', properties: { x: gated } }] },
  ],
])(
  'finds a condition inside %s, with or without a reference beside it',
  (_, field) => {
    // A handler, or a reference, opens a group; the condition alone keeps it closed.
    const facts = [
      object({ on: number, beside: handler }),
      object({ on: number, beside: handler, field }),
      object({ on: number, beside: ref }, { T: number }),
      object({ on: number, beside: ref, field }, { T: number }),
    ].map(({ root }) => readAdmissionFeatures(root));
    const answers = [true, false, true, false];
    expect(facts.map(({ opensVirtualGroups }) => opensVirtualGroups)).toEqual(answers);
    expect(facts.map(({ isUnconditional }) => isUnconditional)).toEqual(answers);
  },
);

it('asks no leaf for its layout', () => {
  const asked: string[] = [];
  const watch = (edge: EdgeInput): EdgeInput => ({
    ...edge,
    layout: () => {
      asked.push(String(edge.name));
      const { properties, ...rest } = edge.layout();
      return { ...rest, properties: properties.map(watch) };
    },
  });
  const { root } = object({
    leaf: number,
    nullable: { type: ['string', 'null'] },
    box: { type: 'object', properties: { x: number } },
  });
  readAdmissionFeatures(watch(root));
  expect(asked).toEqual(['', 'box']);
});

it('ends at a list whose rows are the list itself, which no holder names', () => {
  const input = object(
    { list: { $ref: '#/$defs/L' } },
    {
      L: { type: 'array', items: { $ref: '#/$defs/L' } },
    },
  );
  expect(readAdmissionFeatures(input.root).recursiveProperties.size).toBe(0);
  const compiled = compileGraph(input);
  if (typeof compiled === 'string') throw new Error(compiled);
  const [, row, ...rest] = compiled.facts.keys();
  expect(rest).toEqual([]);
  expect(row.template[0]).toBe(row);
});

/** A definition with `count` pieces, each of which holds the definition again at a name of its own. */
const branching = (count: number) => {
  const D = {
    type: ['object', 'null'],
    properties: { v: number },
    allOf: Array.from({ length: count }, (_, at) => ({
      controls: { active: './v === ' + at },
      properties: { ['r' + at]: { $ref: '#/$defs/D' } },
    })),
  };
  return object({ p: { $ref: '#/$defs/D' } }, { D });
};

it.each([2, 4, 8, 16])(
  'expands a definition that %i pieces repeat once for each place that names it',
  (count) => {
    const read = vi.spyOn(keys, 'readScanKey');
    const { recursiveProperties } = readAdmissionFeatures(
      branching(count).root,
    );
    expect(recursiveProperties.size).toBe(count);
    // `p`, then the `count` pieces below `p` and below each of the pieces. No reference leads to the root, which needs no key.
    expect(read).toHaveBeenCalledTimes(1 + (count + 1) * count);
  },
);

const nullable = (properties: object, more: object = {}) => ({
  type: ['object', 'null'],
  properties,
  ...more,
});
const named = (name: string) => ({ $ref: '#/$defs/' + name });

it.each([
  ['the first alone', { p: named('A') }],
  ['the second alone', { q: named('B') }],
  ['the first, then the second', { p: named('A'), q: named('B') }],
  ['the second, then the first', { q: named('B'), p: named('A') }],
])(
  'names every property of a ring of two definitions entered at %s',
  (_, places) => {
    const { root } = object(places, {
      A: nullable({
        box: { type: 'object', properties: { b: named('B') } },
        beside: named('C'),
      }),
      B: nullable({ v: number, a: named('A') }),
      C: nullable({ v: number }),
    });
    expect(
      [...readAdmissionFeatures(root).recursiveProperties].sort(),
    ).toEqual([
      '#/$defs/A/properties/box',
      '#/$defs/A/properties/box/properties/b',
      '#/$defs/B/properties/a',
    ]);
  },
);

it('ends below a condition that gives each row an edge of its own', () => {
  const rows = { type: 'array', items: named('N') };
  const { root } = object(
    { rows },
    {
      N: nullable(
        { v: number },
        {
          allOf: [{ controls: { active: './v === 1' }, properties: { rows } }],
        },
      ),
    },
  );
  expect(readAdmissionFeatures(root)).toEqual({
    isUnconditional: false,
    opensVirtualGroups: false,
    recursiveProperties: new Set(['#/$defs/N/allOf/0/properties/rows']),
    alternativeBearers: new Set(),
  });
});

/** An expression of `count` kinds, each with two expressions of its own; a tag chooses the kind, or nothing does. */
const expressions = (count: number, tag?: object) => {
  const kinds = Array.from({ length: count }, (_, at) => ({
    properties: {
      kind: { const: 'k' + at },
      ['v' + at]: number,
      left: named('expression'),
      right: named('expression'),
    },
  }));
  const properties = { kind: { type: 'string' } };
  return object(
    { root: named('expression') },
    { expression: nullable(properties, { ...tag, oneOf: kinds }) },
  );
};

it.each([
  ['a tag chooses', { controls: { discriminator: 'kind' } }],
  ['nothing chooses', undefined],
])(
  'reads the declarations of an expression whose kind %s from the shortest way to each',
  (_, tag) => {
    const read = (count: number) => {
      let declarations = 0;
      const watch = (edge: EdgeInput): EdgeInput => {
        declarations += edge.contributions.length;
        return {
          ...edge,
          layout: () => {
            const { properties, ...rest } = edge.layout();
            return { ...rest, properties: properties.map(watch) };
          },
        };
      };
      const { recursiveProperties } = readAdmissionFeatures(
        watch(expressions(count, tag).root),
      );
      expect(recursiveProperties.size).toBeGreaterThan(0);
      return declarations;
    };
    // The kinds of a level meet at one address, so twice the kinds read their declarations four times. Every level further
    // down would multiply them by the kinds once more.
    expect(read(20) / read(10)).toBeLessThan(5);
  },
);

it('names the properties of a cycle whichever field of the root leads to it first', () => {
  // `handled-regions/810067`. The `next` of `A` is a list wherever `A` stands, so the object that a condition names there never shows and
  // has no node. The one field is named by the first reference below it, also where `p1` leads to it under a condition.
  const A = nullable(
    { v: number },
    {
      allOf: [
        {
          properties: {
            next: {
              type: 'array',
              prefixItems: [named('A'), named('A')],
              items: named('A'),
            },
            kids: { type: 'array', items: named('B') },
          },
        },
        {
          controls: { active: '/on === 1' },
          properties: { next: { ...named('B'), properties: { z: number } } },
        },
      ],
    },
  );
  const p0 = named('A');
  const p1 = { ...named('B'), controls: { active: '../on === 1' } };
  const read = (properties: object) =>
    [
      ...readAdmissionFeatures(
        object(properties, { A, B: nullable({ next: named('A') }) }).root,
      ).recursiveProperties,
    ].sort();
  const names = read({ on: number, p0, p1 });
  expect(names).toEqual([
    '#/$defs/A/allOf/0/properties/kids',
    '#/$defs/A/allOf/1/properties/next',
    '#/$defs/B/properties/next',
  ]);
  expect(read({ on: number, p1, p0 })).toEqual(names);
});

it('finds a cycle below a list that a bare reference shares with its target', () => {
  // `top` and `rows` share one template, where the reference and its target come to stand at one address.
  const { root } = object(
    { top: { $ref: '#/$defs/N/properties/rows' } },
    {
      N: nullable({
        next: named('N'),
        rows: { type: 'array', items: named('N') },
      }),
    },
  );
  expect([...readAdmissionFeatures(root).recursiveProperties].sort()).toEqual([
    '#/$defs/N/properties/next',
    '#/$defs/N/properties/rows',
  ]);
});

it('expands every kind of two definitions that name each other', () => {
  const kinds = (count: number, own: string, other: string) =>
    nullable(
      { kind: { type: 'string' } },
      {
        controls: { discriminator: 'kind' },
        oneOf: Array.from({ length: count }, (_, at) => ({
          properties: {
            kind: { const: own + at },
            first: named(own),
            second: named(other),
          },
        })),
      },
    );
  const { root } = object(
    { top: named('statement') },
    {
      expression: kinds(20, 'expression', 'statement'),
      statement: kinds(20, 'statement', 'expression'),
    },
  );
  const { recursiveProperties } = readAdmissionFeatures(root);
  expect([...recursiveProperties].sort()).toEqual([
    '#/$defs/expression/oneOf/0/properties/first',
    '#/$defs/expression/oneOf/0/properties/second',
    '#/$defs/statement/oneOf/0/properties/first',
    '#/$defs/statement/oneOf/0/properties/second',
  ]);
});

it('stops with an internal error at a cycle that the scan did not name', () => {
  // Without the name, the property would expand inside its own template without end.
  const input = object({ top: named('N') }, { N: nullable({ next: named('N') }) });
  const admission = readAdmissionFeatures(input.root);
  expect(typeof compileRoot(input, admission)).toBe('object');
  expect(() =>
    compileRoot(input, { ...admission, recursiveProperties: new Set() }),
  ).toThrow('internal: #/$defs/N/properties/next comes back inside its own');
});

it.each([
  ['a tag chooses', { controls: { discriminator: 'kind' } }, 3],
  ['nothing chooses', undefined, 3],
])(
  'compiles an expression whose kind %s into the same graphs however many kinds it has',
  (_, tag, graphCount) => {
    for (const count of [5, 20]) {
      const compiled = compileGraph(expressions(count, tag));
      if (typeof compiled === 'string') throw new Error(compiled);
      expect(compiled.facts.size).toBe(graphCount);
    }
  },
);
