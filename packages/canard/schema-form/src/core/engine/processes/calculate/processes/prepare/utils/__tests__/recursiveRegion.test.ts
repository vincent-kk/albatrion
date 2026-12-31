import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { blueprint } from '@/schema-form/core/engine/processes/compile';

import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';
import { readAdmissionFeatures } from '../compileGraph/utils/readAdmissionFeatures';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

const ref = { $ref: '#/$defs/node' };
const x = { type: 'number', default: 3 };
const node = {
  type: ['object', 'null'],
  properties: { v: { type: 'number' }, next: ref },
};
const initial = {
  t: { v: 0, next: { v: 1, next: { v: 2, next: { v: 3, next: { v: 4, next: null } } } } },
};

it.each([
  [1, false],
  [2, false],
  [3, false],
  [1, true],
  [2, true],
  [3, true],
] as const)('applies the piece only at depth %i with written object type %s', (depth, typed) => {
  const wrap = (properties: object) => typed ? { type: 'object', properties } : { properties };
  let t = wrap({ x });
  for (let level = 0; level < depth; level++) t = wrap({ next: t });
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { t: ref },
      allOf: [{ properties: { t } }],
      $defs: { node },
    } as AuthoredSchema,
    defaultValue: initial as never,
  });
  const expected = structuredClone(initial);
  let current: object = expected.t;
  for (let level = 0; level < depth; level++) current = (current as { next: object }).next;
  Object.assign(current, { x: 3 });
  expect(root.outputValue).toStrictEqual(expected);
});

it('repeats a piece on the back edge at every expansion', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { t: ref },
      $defs: { node: { ...node, properties: { next: { ...ref, properties: { x } } } } },
    } as AuthoredSchema,
    defaultValue: { t: { next: { next: { next: null } } } } as never,
  });
  expect(root.outputValue).toStrictEqual({
    t: { next: { x: 3, next: { x: 3, next: null } } },
  });
});

it('finds a second cycle under a joined declaration on the first cycle', () => {
  const link = (name: string) => ({ $ref: '#/$defs/' + name });
  const nullable = (properties: object) => ({ type: ['object', 'null'], properties });
  const piece = {
    controls: { active: '/on === 1' },
    properties: { next: { properties: { extra: link('X') } } },
  };
  const input = buildGraphInput(blueprint({
    type: 'object',
    properties: { on: { type: 'number' }, head: link('A') },
    $defs: {
      A: nullable({ next: link('B') }),
      B: nullable({ up: { allOf: [link('A'), piece] } }),
      X: nullable({ x: link('X') }),
    },
  } as AuthoredSchema));
  expect(readAdmissionFeatures(input.root).recursiveProperties).toContain('#/$defs/X/properties/x');
});

it('ends a recursive binding even when each expansion creates a new layout', () => {
  const input = buildGraphInput(blueprint({
    ...ref,
    $defs: {
      node: {
        type: 'object',
        properties: { next: { ...ref, controls: { active: true } } },
      },
    },
  }));
  const compiled = compileGraph(input);
  expect(typeof compiled === 'string' ? compiled : compiled.facts.size).toBe(2);
});

const refer = { $ref: '#/$defs/A' };
const when = (active: string, piece: object) => ({ ...piece, controls: { active } });
const next = (schema: object) => ({ properties: { next: schema } });
it.each<[string, object[]]>([
  ['null', [when('/u === 1', next({ allOf: [when('/u === 1', { type: 'null' })] })), when('/u === 1', next(refer))]],
  ['a string', [when('/u !== 1', next({ allOf: [when('/v === 1', { type: 'string' }), when('/v !== 1', refer)] }))]],
  ['a list', [when('/u !== 1', next({ allOf: [when('/v === 1', { items: { type: 'number' } }), when('/v !== 1', refer)] }))]],
])('leaves a property that comes back to a region also where the field can be %s', (_, allOf) => {
  const number = { type: 'number' };
  const jsonSchema = { type: 'object', properties: { u: number, v: number, r: refer }, $defs: { A: { allOf } } };
  const root = nodeFromJSONSchema({ jsonSchema: jsonSchema as AuthoredSchema, defaultValue: { u: 1, v: 1, r: {} } as never });
  expect(root.find('/r')!.type).toBe('object');
});

it.each<[string, object, object]>([
  ['on the row', { items: { $ref: '#/$defs/B' } }, when('/v === 1', { properties: {} })],
  ['beside its reference', { items: when('/v === 1', { $ref: '#/$defs/B' }) }, { properties: {} }],
  ['on the field and on the row', when('/v === 1', { items: { $ref: '#/$defs/B' } }), when('/v === 1', { properties: {} })],
  ['on a tuple', { prefixItems: [{ $ref: '#/$defs/B' }] }, when('/v === 1', { properties: {} })],
])('binds a condition of rows that a field has only on the levels below the first: %s', (_, rows, B) => {
  const number = { type: 'number' };
  const allOf = [when('../go === 1', refer), { type: 'object' }, rows].map(next);
  const jsonSchema = { type: 'object', properties: { v: number, r: refer }, $defs: { A: { properties: { go: number }, allOf }, B } };
  const root = nodeFromJSONSchema({ jsonSchema: jsonSchema as AuthoredSchema, defaultValue: { v: 1, r: { go: 1, next: { go: 0 } } } as never });
  expect(root.find('/r/next')!.type).toBe('object');
  expect(root.find('/r/next/go')!.value).toBe(0);
});

it('opens a field that comes back below itself with the same declarations and a type without children', () => {
  const number = { type: 'number' };
  const [A, B, C] = ['A', 'B', 'C'].map((name) => ({ $ref: `#/$defs/${name}` }));
  const jsonSchema = {
    type: 'object',
    properties: { r: A },
    $defs: {
      A: { properties: { x: number, next: when('../x === 1', C) } },
      B: { allOf: [next(when('../x === 1', B)), when('./x === 1', A)] },
      C: { type: 'null', allOf: [next(B)] },
    },
  };
  const root = nodeFromJSONSchema({ jsonSchema: jsonSchema as AuthoredSchema, defaultValue: { r: { x: 1 } } as never });
  expect(root.find('/r/x')!.value).toBe(1);
  expect(root.find('/r/next')!.isNullable).toBe(true);
});

const number = { type: 'number' };
/** An object whose field stands under a condition, so that whoever builds it needs the compiled expression. */
const conditioned = { properties: { e: when('/v === 1', number) } };

it.each<[string, object, object]>([
  ['as a field', { type: 'object', properties: { in: { $ref: '#/$defs/A' } } }, { in: { go: 0 } }],
  ['as rows', { type: 'array', items: { $ref: '#/$defs/A' } }, [{ go: 0 }]],
])('binds what a neighbour of the field that comes back has only on the levels below: %s', (_, back, value) => {
  const k = [{ type: 'object' }, { items: conditioned }].map((piece) => ({ properties: { k: piece } }));
  const A = { properties: { go: number }, allOf: [...k, next(when('../go === 1', back))] };
  const jsonSchema = { type: 'object', properties: { v: number, r: refer }, $defs: { A } };
  const defaultValue = { v: 1, r: { go: 1, next: value } };
  const root = nodeFromJSONSchema({ jsonSchema: jsonSchema as AuthoredSchema, defaultValue: defaultValue as never });
  expect(root.find('/r/k')!.type).toBe('object');
  expect(root.outputValue).toStrictEqual(defaultValue);
});

it('binds what two definitions bring only in the order of the second place that uses them', () => {
  // `P` gives `m` no name, because a field that has rows and names at once is refused.
  const P = { properties: { m: { properties: {} } } };
  const Q = { properties: { m: { items: conditioned } } };
  const use = (...names: string[]) => ({ allOf: names.map((name) => ({ properties: { k: { $ref: `#/$defs/${name}` } } })) });
  const open = (properties: object) =>
    nodeFromJSONSchema({
      jsonSchema: { type: 'object', properties: { v: number, ...properties }, $defs: { P, Q } } as AuthoredSchema,
      defaultValue: { v: 1 } as never,
    });
  const both = open({ x: use('P', 'Q'), y: use('Q', 'P') });
  expect(both.find('/x/k/m')!.type).toBe(open({ x: use('P', 'Q') }).find('/x/k/m')!.type);
  expect(both.find('/y/k/m')!.type).toBe(open({ y: use('Q', 'P') }).find('/y/k/m')!.type);
});
