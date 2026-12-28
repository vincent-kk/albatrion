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
    const conditions = [
      object({ on: number, field }),
      object({ on: number, field, q: ref }, { T: number }),
    ].map(({ root }) => readAdmissionFeatures(root).hasGate);
    expect(conditions).toEqual([true, true]);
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

it('finds a list whose rows are the list itself, which no holder names', () => {
  const { root } = object(
    { list: { $ref: '#/$defs/L' } },
    {
      L: { type: 'array', items: { $ref: '#/$defs/L' } },
    },
  );
  expect(readAdmissionFeatures(root).recursiveProperties).toBeDefined();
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
    expect(recursiveProperties?.size).toBe(count);
    // The root and `p`, then the `count` pieces below `p` and below each of the pieces.
    expect(read).toHaveBeenCalledTimes(2 + (count + 1) * count);
  },
);
