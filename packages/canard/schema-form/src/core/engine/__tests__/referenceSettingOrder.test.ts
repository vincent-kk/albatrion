import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const number = { type: 'number' };
const throughD = { $ref: '#/$defs/d' };

/** Make the same property arrive through an outer reference and through its use. */
function mount(target: object, local: object, d = {}, initial = {}): FieldNode {
  return nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: { h: { type: 'object', properties: target }, d, e: throughD },
      properties: {
        o: { $ref: '#/$defs/h', properties: { f: local } },
        s: number, a: number, b: number, out: number,
      },
    } as AuthoredSchema,
    defaultValue: { o: initial, s: 1, a: 4, b: 6 } as never,
  }) as FieldNode;
}

it.each([{ k: number, f: number }, { f: number, k: number }])(
  'ranks the applied piece after its own field with target properties %j',
  (target) => {
    const local = { ...number, default: 5, allOf: [{ ...number, default: 8 }] };
    const f = mount(target, local).find('/o/f')!;
    expect(f.value).toBe(8);
    expect(f.jsonSchema).toHaveProperty('default', 8);
  },
);

it('applies the $ref sibling decision to a child regardless of unrelated siblings', () => {
  const D = { type: 'object', properties: { n: number, m: { ...number, default: 2 } } };
  for (const [piece, expected] of [[{}, 3], [{ allOf: [{ default: 8 }] }, 8]] as const) {
    const p = { $ref: '#/$defs/D', properties: { m: { default: 3, ...piece } } };
    const root = nodeFromJSONSchema({
      jsonSchema: { type: 'object', $defs: { D }, properties: { p } } as AuthoredSchema,
      defaultValue: { p: {} } as never,
    }) as FieldNode;
    expect(root.find('/p/m')!.value).toBe(expected);
  }
});

it('ranks a target piece above the direct setting and below an equal piece at the use', () => {
  const target = { f: { ...number, default: 1, allOf: [{ ...number, default: 7 }] } };
  const local = { ...number, default: 5 };
  expect(mount(target, local).find('/o/f')!.value).toBe(7);
  const both = { ...local, allOf: [{ ...number, default: 8 }] };
  expect(mount(target, both).find('/o/f')!.value).toBe(8);
  const nested = { ...local, allOf: [throughD] };
  expect(mount(target, nested, { ...number, default: 2 }).find('/o/f')!.value).toBe(2);
});

it.each([throughD, { $ref: '#/$defs/e' }])(
  'compares outer owners before counting inner hops through %j',
  (local) => {
    const target = { f: { ...number, default: 1, title: 'target', minimum: 1 } };
    const d = { ...number, default: 2, title: 'use', minimum: 0 };
    const field = mount(target, local, d).find('/o/f')!;
    expect(field.value).toBe(2);
    expect(field.jsonSchema).toMatchObject({ default: 2, title: 'use', minimum: 1 });
  },
);

it('takes the formula and the observed paths from the same nested use', () => {
  const target = { f: { ...number, controls: { derived: '/s + 1', watch: ['/a'] } } };
  const d = { ...number, controls: { derived: '/s + 2', watch: ['/b'] } };
  const root = mount(target, throughD, d);
  const field = root.find('/o/f')!;
  expect(field.watchValues).toEqual([6]);
  field.setValue(23);
  root.find('/a')!.setValue(5);
  expect(field.value).toBe(23);
  root.find('/b')!.setValue(7);
  expect(field.value).toBe(3);
});

it('takes the nested handler when the target also writes', () => {
  const target = { f: { ...number, controls: { inject: () => ({ '/out': 1 }) } } };
  const d = { ...number, controls: { inject: () => ({ '/out': 2 }) } };
  const root = mount(target, throughD, d, { f: 7 });
  root.find('/o/f')!.setValue(8);
  expect(root.find('/out')!.value).toBe(2);
});

it.each([
  [{ type: 'string' }, 'omitEmpty', ''],
  [{ type: 'array', items: { type: 'string' } }, 'omitTrailingEmpty', ['a', '']],
] as const)('keeps the output when a nested use overrides %j %s', (shape, key, f) => {
  const target = { f: { ...shape, options: { [key]: true } } };
  const d = { ...shape, options: { [key]: false } };
  expect(mount(target, throughD, d, { f }).outputValue).toMatchObject({ o: { f } });
});
