import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const number = { type: 'number' };
const refer = (name: string) => ({ $ref: '#/$defs/' + name });
const when = (active: string, schema: object) => ({
  ...schema,
  controls: { active },
});
const open = (schema: object, defaultValue: object) =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', ...schema } as AuthoredSchema,
    defaultValue: defaultValue as never,
    validator: createTestValidator(),
  });

it('keeps the rows a field opens apart from the rows a fragment opens when loaded data is first read', () => {
  // `other` is 2 as soon as its fragment applies, so `rest` never stays. Only a row that shows when the numbers are first
  // read becomes an object.
  const list = refer('L');
  const root = open(
    {
      properties: { dial: number },
      allOf: [
        when('./dial === 5', { properties: { q: { ...list, title: 'q' } } }),
        { properties: { p: when('../dial === 1', list) } },
        when('./dial === 1', {
          properties: { other: { ...number, default: 2 } },
        }),
      ],
      $defs: {
        L: { type: 'array', items: refer('D') },
        D: {
          type: 'object',
          properties: {},
          allOf: [
            when('/other !== 2', {
              properties: { rest: { ...number, default: 17 } },
            }),
          ],
        },
      },
    },
    { dial: 1, p: [3, 4] },
  );
  expect(root.value).toEqual({ dial: 1, p: [{}, {}], other: 2 });
});

it('marks a required name at a place with one declaration and at a place that chooses among several', () => {
  const box = refer('D');
  const level = { d: { n: { x: 1, m: { n: null } } } };
  const root = open(
    {
      properties: {
        a: number,
        q: when('../a !== 9', {
          type: 'object',
          allOf: [{ properties: { d: box } }],
        }),
        p: when('../a !== 8', { type: 'object', properties: { d: box } }),
      },
      $defs: {
        D: {
          type: 'object',
          properties: {
            n: {
              type: ['object', 'null'],
              required: ['x'],
              properties: { x: number, m: box },
            },
          },
        },
      },
    },
    { a: 1, p: level, q: level },
  );
  expect(root.find('/q/d/n/x')!.isRequired).toBe(true);
  expect(root.find('/p/d/n/x')!.isRequired).toBe(true);
});

it('lets a definition apply through a condition and through its negation', () => {
  const root = open(
    {
      properties: { g: number, k: number },
      allOf: [
        {
          if: { properties: { g: { const: 1 } }, required: ['g'] },
          then: { properties: { e: refer('A') } },
          else: { properties: { e: refer('A') } },
        },
      ],
      $defs: {
        A: when('/k !== 1', { type: 'object', properties: { x: number } }),
      },
    },
    { g: 0, k: 0, e: { x: 1 } },
  );
  expect(root.value).toEqual({ g: 0, k: 0, e: { x: 1 } });
  root.find('/g')!.setValue(1 as never);
  expect(root.value).toEqual({ g: 1, k: 0, e: { x: 1 } });
  root.find('/k')!.setValue(1 as never);
  expect(root.value).toEqual({ g: 1, k: 1 });
});

it('asks a condition again that reads the whole of the level it stands in', () => {
  const root = open(
    {
      properties: { top: refer('N') },
      $defs: {
        N: {
          type: 'object',
          properties: {
            v: number,
            w: when('((../) || {}).v === 1', { ...number, default: 1 }),
            next: when('../v > 0', refer('N')),
          },
        },
      },
    },
    {},
  );
  root.find('/top/v')!.setValue(1 as never);
  expect(root.find('/top/next/w')?.value).toBeUndefined();
  root.find('/top/next/v')!.setValue(1 as never);
  expect(root.find('/top/next/w')!.value).toBe(1);
  expect(root.value).toEqual({ top: { v: 1, w: 1, next: { v: 1, w: 1 } } });
});
