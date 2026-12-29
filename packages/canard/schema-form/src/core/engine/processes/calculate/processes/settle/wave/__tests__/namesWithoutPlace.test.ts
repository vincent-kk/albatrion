import { describe, expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { fireHandler } from './fixtures/fireHandler';
import type { WriteCase } from './fixtures/settleWrite';

const number = { type: 'number' };
const box = { type: 'object', properties: { a: number } };
const rows = { type: 'array', items: box };
const either = {
  type: ['object', 'array'],
  properties: { a: number },
  items: number,
};

/** The entry without a place comes first or alone, or its address is the last one that ends in `t`. */
const findPointer = (write: unknown): string => {
  const pointers = Object.keys(Object(write));
  return pointers.filter((to) => to.endsWith('/t')).pop() ?? pointers[0];
};

/** Every output is the answer of the Lean model, which drops the entry before anything is made on its way. */
describe('an entry whose names lead nowhere is dropped alone and named', () => {
  it.each<WriteCase>([
    ['below a number', { a: number }, { a: 1 }, { '/a/t': 5 }, { a: 1 }],
    [
      'below a text',
      { a: { type: 'string' } },
      { a: 'x' },
      { '/a/t': 5 },
      { a: 'x' },
    ],
    [
      'below a truth value',
      { a: { type: 'boolean' } },
      { a: true },
      { '/a/t': 5 },
      { a: true },
    ],
    [
      'below a null',
      { a: { type: 'null' } },
      { a: null },
      { '/a/t': 5 },
      { a: null },
    ],
    [
      'at a position below a number',
      { a: number },
      { a: 1 },
      { '/a/0': 5 },
      { a: 1 },
    ],
    [
      'below a number, with nothing to write',
      { a: number },
      { a: 1 },
      { '/a/t': undefined },
      { a: 1 },
    ],
    [
      'below a number the load brought',
      { a: number },
      { a: 1 },
      { '/a/t': 5 },
      { a: 1 },
      'load',
    ],
    [
      'below a number of a row',
      { rows },
      { rows: [{ a: 1 }] },
      { '/rows/0/a/t': 5 },
      { rows: [{ a: 1 }] },
    ],
    [
      'at a name of a list',
      { rows },
      { rows: [{ a: 1 }] },
      { '/rows/t': 5 },
      { rows: [{ a: 1 }] },
    ],
    [
      'at a position with a leading zero',
      { rows: { type: 'array', items: number } },
      { rows: [7, 8] },
      { '/rows/00': 5 },
      { rows: [7, 8] },
    ],
    [
      'at a name of a list without items',
      { rows: { type: 'array' } },
      { rows: [7, 8] },
      { '/rows/t': 5 },
      { rows: [7, 8] },
    ],
    [
      'at a name of a list nobody declares',
      {},
      { x: [1, 2] },
      { '/x/t': 5 },
      { x: [1, 2] },
    ],
    [
      'at a declared name while the field holds a list',
      { u: either },
      { u: [1, 2] },
      { '/u/a': 5 },
      { u: [1, 2] },
    ],
    [
      'at a name of a list an earlier entry gave',
      { u: either },
      {},
      { '/u': [1], '/u/t': 5, '/u/0': 7 },
      { u: [7] },
    ],
    [
      'below a number of a list an earlier entry gave',
      { u: either },
      {},
      { '/u': [4, 5], '/u/0/t': 5 },
      { u: [4, 5] },
    ],
    [
      'below a number of a row an earlier entry gave',
      { rows },
      { rows: [] },
      { '/rows': [{ a: 1 }, { a: 2 }], '/rows/1/a/t': 5, '/rows/0/a': 9 },
      { rows: [{ a: 9 }, { a: 2 }] },
    ],
  ])('%s', (_, properties, initial, write, output, first) => {
    const form = fireHandler(properties, initial, write, first);
    expect(form.output).toEqual(output);
    const cause = findPointer(write);
    expect(form.error).toMatchObject({
      code: FormErrorCode.InjectTargetMissing,
      details: { path: cause, sourcePath: '/go', cause },
    });
  });

  const chosen = {
    type: 'object',
    properties: { on: number },
    allOf: [
      {
        controls: { active: './on === 1' },
        properties: { in: { type: 'array', items: number } },
      },
    ],
  };
  it.each([
    [
      'an object without a value',
      { type: 'object', properties: { in: box } },
      {},
      '/outer/in/a/t',
      undefined,
    ],
    [
      'a null',
      {
        type: 'object',
        properties: { in: { ...box, type: ['object', 'null'] } },
      },
      { in: null },
      '/outer/in/a/t',
      null,
    ],
    [
      'a list without a value that a chosen piece declares',
      chosen,
      { on: 1 },
      '/outer/in/0/t',
      undefined,
    ],
  ])(
    'makes nothing on the way through %s',
    (_, outer, initial, address, value) => {
      const write = { [address]: 5 };
      const { root } = fireHandler({ outer }, { outer: initial }, write);
      expect(root.find('/outer/in')!.value).toBe(value);
    },
  );

  it('applies the other entries of the return and keeps the input', () => {
    const write = { '/a/t': 5, '/k': 6, '/rows/t': 7, '/rows/0/a': 8 };
    const { root, error } = fireHandler(
      { a: number, rows },
      { a: 1, rows: [{ a: 1 }] },
      write,
    );
    expect(root.outputValue).toEqual({ go: 1, a: 1, rows: [{ a: 8 }], k: 6 });
    expect(error.details).toMatchObject({ path: '/a/t' });
  });
});
