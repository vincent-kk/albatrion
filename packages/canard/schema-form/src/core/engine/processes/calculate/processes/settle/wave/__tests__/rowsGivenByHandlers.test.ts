import { describe, expect, it } from 'vitest';

import { fireHandler } from './fixtures/fireHandler';

const number = { type: 'number' };
type Case = [
  title: string,
  properties: Readonly<Record<string, unknown>>,
  initial: object,
  write: Readonly<Record<string, unknown>>,
  output: object,
  first?: 'load',
];
const settle = (...[, properties, initial, write, output, first]: Case) => {
  const { error, ...form } = fireHandler(properties, initial, write, first);
  expect(error).toBeUndefined();
  expect(form.output).toEqual(output);
};

/** Every output is the answer of the Lean model. */
describe('a row no declaration makes a field, in a list a handler gives', () => {
  it.each<Case>([
    [
      'to a list without items',
      { rows: { type: 'array' } },
      {},
      { '/rows': [7, 8] },
      { rows: [7, 8] },
    ],
    [
      'past the prefix of a tuple',
      { rows: { type: 'array', prefixItems: [number] } },
      {},
      { '/rows': [7, 8, 9] },
      { rows: [7, 8, 9] },
    ],
    [
      'in the place of a longer list',
      { rows: { type: 'array' } },
      { rows: [1, 2, 3] },
      { '/rows': [7] },
      { rows: [7] },
    ],
    [
      'in the place of a shorter list',
      { rows: { type: 'array' } },
      { rows: [1] },
      { '/rows': [7, 8] },
      { rows: [7, 8] },
    ],
    [
      'with a null and an object',
      { rows: { type: 'array' } },
      { rows: [1, 2] },
      { '/rows': [null, { u: 1 }] },
      { rows: [null, { u: 1 }] },
    ],
    [
      'over nulls and objects',
      { rows: { type: 'array' } },
      { rows: [null, { u: 1 }] },
      { '/rows': [5, 6] },
      { rows: [5, 6] },
    ],
    [
      'inside an object that was null',
      { o: { type: ['object', 'null'], properties: { l: { type: 'array' } } } },
      { o: null },
      { '/o': { l: [6, { c: 7 }] } },
      { o: { l: [6, { c: 7 }] } },
    ],
    [
      'that a formula reads',
      {
        rows: { type: 'array' },
        seen: { type: 'number', controls: { derived: '/rows/1 + 1' } },
      },
      { rows: [1, 2] },
      { '/rows': [5, 6, 7] },
      { rows: [5, 6, 7], seen: 7 },
    ],
    [
      'beside the rows the load brought',
      { rows: { type: 'array' } },
      { rows: [1, { b: 1 }, { b: 2 }] },
      { '/rows': [5, { b: 6, c: 7 }, 8, 9] },
      { rows: [1, { b: 1, c: 7 }, { b: 2 }] },
      'load',
    ],
  ])('has its value %s', settle);
});
