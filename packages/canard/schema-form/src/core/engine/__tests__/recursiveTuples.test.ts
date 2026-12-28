import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

/** Each use of the same row definition must still resolve through the enclosing array. */
const row = { $ref: '#/$defs/row' } as const;
const number = { type: 'number' } as const;

it.each([
  ['tuple', { prefixItems: [row] }, { prefixItems: [row], items: row }, []],
  ['width-1-2-0-0', { prefixItems: [row] }, { prefixItems: [row, row], items: row }, []],
  ['width-2-0-1-1', { prefixItems: [number, number], items: row }, { items: row }, [0, 0]],
] as const)('binds each recursive position to its own host in %s', (_, outer, inner, prefix) => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { n: { type: 'array', ...outer } },
      $defs: {
        row: { type: 'object', properties: { n: { type: 'array', ...inner } } },
      },
    } as AuthoredSchema,
    defaultValue: {} as never,
  });
  const input = { n: [...prefix, { n: [{}, {}] }] };
  root.setValue(input as never);
  expect(root.outputValue).toEqual(input);
  const list = root.find('/n/' + prefix.length + '/n')!;
  expect(list.find('0')!.value).toEqual({});
  expect(list.find('1')!.value).toEqual({});
});

it('applies the condition in both the tuple and the tail of a nested list', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { n: { type: 'array', prefixItems: [row] } },
      $defs: {
        row: {
          type: 'object',
          properties: {
            n: { type: 'array', prefixItems: [row], items: row },
            h: { ...number, controls: { active: '../v === 1' } },
            v: number,
          },
        },
      },
    } as AuthoredSchema,
    defaultValue: {} as never,
  });
  const input = { n: [{ v: 1, h: 3, n: [{ v: 1, h: 2 }, { v: 1, h: 3 }] }] };
  root.setValue(input as never);
  expect(root.outputValue).toEqual(input);
  expect(root.find('/n/0/n/0/h')!.value).toBe(2);
  expect(root.find('/n/0/n/1/h')!.value).toBe(3);
});
