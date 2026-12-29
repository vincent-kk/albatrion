import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { FormErrorCode } from '@/schema-form/errors';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { fireHandler } from './fixtures/fireHandler';
import { type WriteCase, settleWrite } from './fixtures/settleWrite';

const number = { type: 'number' };

/** Every output is the answer of the Lean model. */
describe('a handler that writes inside the value of a field', () => {
  describe('a path inside a list that holds no fields', () => {
    it.each<WriteCase>([
      [
        'changes a row of a list without items',
        { rows: { type: 'array' } },
        { rows: [1, 2] },
        { '/rows/1': 5 },
        { rows: [1, 5] },
      ],
      [
        'goes on inside a row of a list without items',
        { rows: { type: 'array' } },
        { rows: [1, { u: 1 }] },
        { '/rows/1/t': 5 },
        { rows: [1, { u: 1, t: 5 }] },
      ],
      [
        'changes a row past the prefix of a tuple',
        { rows: { type: 'array', prefixItems: [number] } },
        { rows: [1, 2] },
        { '/rows/1/t': 5 },
        { rows: [1, { t: 5 }] },
      ],
    ])('%s', settleWrite);
  });

  describe('a value that a field without a type shows whole', () => {
    const x = { enum: [1, 2] };
    it.each<WriteCase>([
      ['adds a key', { x }, { x: { u: 1 } }, { '/x/t': 5 }, { x: { u: 1, t: 5 } }],
      ['goes on inside a key', { x }, { x: { u: { v: 1 } } }, { '/x/u/t': 5 }, { x: { u: { v: 1, t: 5 } } }],
      ['changes a position', { x }, { x: [1, 2] }, { '/x/1': 5 }, { x: [1, 5] }],
      ['makes an object where a text stands', { x }, { x: 'a' }, { '/x/t': 5 }, { x: { t: 5 } }],
    ])('%s', settleWrite);
  });

  describe('a value an earlier entry of the return gave', () => {
    it.each<WriteCase>([
      [
        'takes a key at a new row',
        {
          rows: {
            type: 'array',
            items: { type: 'object', properties: { a: number } },
          },
        },
        {},
        { '/rows': [{ a: 1 }, { a: 2 }], '/rows/1/t': 5 },
        { rows: [{ a: 1 }, { a: 2, t: 5 }] },
      ],
      [
        'takes a field deep inside an object that was null',
        {
          box: {
            type: ['object', 'null'],
            properties: {
              in: { type: 'object', properties: { b: number, c: number } },
            },
          },
        },
        { box: null },
        { '/box': { in: { b: 6, c: 7 } }, '/box/in/b': 9 },
        { box: { in: { b: 9, c: 7 } } },
      ],
      [
        'takes a key deep inside an object that was null',
        {
          box: {
            type: ['object', 'null'],
            properties: {
              in: { type: 'object', properties: { b: number, c: number } },
            },
          },
        },
        { box: null },
        { '/box': { in: { b: 6, c: 7 } }, '/box/in/t': 9 },
        { box: { in: { b: 6, c: 7, t: 9 } } },
      ],
      [
        'ends a key written before it',
        { box: { type: 'object', properties: { a: number } } },
        { box: { a: 1 } },
        { '/box/t': 5, '/box': { a: 4 } },
        { box: { a: 4 } },
      ],
      [
        'takes a key after the object was cleared',
        { box: { type: 'object', properties: { a: number } } },
        { box: { a: 1, t: 2 } },
        { '/box': undefined, '/box/t': 5 },
        { box: { t: 5 } },
      ],
      [
        'takes a key at a new row of a list without items',
        { rows: { type: 'array' } },
        {},
        { '/rows': [7, 8], '/rows/1/t': 5 },
        { rows: [7, { t: 5 }] },
      ],
    ])('%s', settleWrite);
  });

  describe('what the load brought', () => {
    it.each<WriteCase>([
      [
        'keeps a key and what lies in it',
        { box: { type: 'object', properties: { a: number } } },
        { box: { t: { u: 1 } } },
        { '/box/t/u': 5 },
        { box: { t: { u: 1 } } },
        'load',
      ],
      [
        'is joined by a name it did not bring',
        { box: { type: 'object', properties: { a: number } } },
        { box: { t: { u: 1 } } },
        { '/box/t/v': 5 },
        { box: { t: { u: 1, v: 5 } } },
        'load',
      ],
      [
        'is joined by the names of a whole object',
        { box: { type: 'object', properties: { a: number } } },
        { box: { a: 1, t: { u: 1 } } },
        { '/box': { a: 9, t: { u: 9, v: 9 }, w: 9 } },
        { box: { a: 1, t: { u: 1, v: 9 }, w: 9 } },
        'load',
      ],
      [
        'keeps the row of a list without items and is joined there',
        { rows: { type: 'array' } },
        { rows: [1, { u: 1 }] },
        { '/rows/0': 5, '/rows/1/v': 5 },
        { rows: [1, { u: 1, v: 5 }] },
        'load',
      ],
      [
        'keeps a null that hides the object',
        { box: { type: ['object', 'null'], properties: { a: number } } },
        { box: null },
        { '/box/t': 5 },
        { box: null },
        'load',
      ],
    ])('%s', settleWrite);
  });

  describe('a field that takes an object and a list', () => {
    const u = {
      type: ['object', 'array'],
      properties: { a: number },
      items: number,
    };
    it.each<WriteCase>([
      [
        'takes a position of a list an earlier entry gave',
        { u },
        { u: { a: 1 } },
        { '/u': [7, 8], '/u/0': 5 },
        { u: [5, 8] },
      ],
      [
        'takes the same name as a key of an object an earlier entry gave',
        { u },
        { u: [7, 8] },
        { '/u': { a: 3 }, '/u/0': 5 },
        { u: { 0: 5, a: 3 } },
      ],
      [
        'takes it as a key after it was cleared',
        { u },
        { u: [7, 8] },
        { '/u': undefined, '/u/0': 5 },
        { u: { 0: 5 } },
      ],
    ])('%s', settleWrite);
  });
});

it('reports a path below a virtual group, which holds no value, and writes the group itself', () => {
  const { output, error } = fireHandler(
    {
      box: {
        type: 'object',
        properties: { from: number, to: number },
        options: { virtual: { range: { fields: ['from', 'to'] } } },
      },
    },
    { box: { from: 1, to: 2 } },
    { '/box/range': [3, 4], '/box/range/0': 5 },
  );
  expect(error).toMatchObject({
    code: FormErrorCode.InjectTargetMissing,
    details: { path: '/box/range/0' },
  });
  expect(output).toEqual({ box: { from: 3, to: 4 } });
});

/** The types of the field, and not the value it cannot read, say what a name is. */
it.each([
  ['keeps an object in a number', number, { u: 1 }, '/x/t', { u: 1 }],
  [
    'gives an object in the place of a list it does not take',
    { type: 'object', properties: { a: number } },
    [1, 2],
    '/x/0',
    { 0: 5 },
  ],
])('%s', (_, x, held, address, source) => {
  const { root } = fireHandler({ x }, { x: held }, { [address]: 5 });
  expect(root.find('/x')!.source).toEqual(source);
});

/** An input that brings an object protects the names it brought, and not the others. */
it.each([
  ['adds a key', '/x/t', { u: 1, t: 5 }],
  ['keeps the key it brought', '/x/u', { u: 1 }],
])('%s to an object that a field without a type gets with the load', (_, address, output) => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        go: { ...number, controls: { inject: () => ({ [address]: 5 }) } },
        x: { enum: [1, 2] },
      },
    } as AuthoredSchema,
    defaultValue: { go: 1, x: { u: 1 } } as never,
  });
  expect(root.find('/x')!.value).toEqual(output);
});
