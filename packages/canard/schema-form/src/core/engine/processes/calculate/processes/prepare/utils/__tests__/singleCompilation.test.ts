import { afterEach, expect, it, vi } from 'vitest';

import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { blueprint } from '@/schema-form/core/engine/processes/compile';

import type { EdgeInput } from '../../../../structures/contract/types/graphInput';
import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';
import * as graphs from '../compileGraph/utils/createGraph';
import { readAdmissionFeatures } from '../compileGraph/utils/readAdmissionFeatures';
import * as keys from '../compileGraph/utils/readBindingKey';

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
    // A handler, or a reference, asks for the routes; the condition alone keeps them closed.
    const opened = [
      object({ on: number, beside: handler }),
      object({ on: number, beside: handler, field }),
      object({ on: number, beside: ref }, { T: number }),
      object({ on: number, beside: ref, field }, { T: number }),
    ].map(({ root }) => readAdmissionFeatures(root).opensSourceRoutes);
    expect(opened).toEqual([true, false, true, false]);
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
    const read = vi.spyOn(keys, 'readBindingKey');
    const { recursiveProperties } = readAdmissionFeatures(
      branching(count).root,
    );
    expect(recursiveProperties.size).toBe(count);
    // The root and `p`, then the `count` pieces below `p` and below each of the pieces.
    expect(read).toHaveBeenCalledTimes(2 + (count + 1) * count);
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
    opensSourceRoutes: false,
    recursiveProperties: new Set(['#/$defs/N/allOf/0/properties/rows']),
    alternativeBearers: new Set(),
  });
});
