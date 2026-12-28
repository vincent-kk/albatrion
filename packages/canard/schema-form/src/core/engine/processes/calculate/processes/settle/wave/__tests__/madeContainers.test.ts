import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { fireHandler } from './fixtures/fireHandler';
import { type WriteCase, settleWrite } from './fixtures/settleWrite';

const number = { type: 'number' };
const wide = {
  type: 'object',
  properties: {
    a: number,
    b: number,
    in: { type: 'object', properties: { p: number, q: number } },
  },
};
const nullable = { ...wide, type: ['object', 'null'] };
const rows = {
  type: 'array',
  items: { type: 'object', properties: { a: number } },
};
const either = {
  type: ['object', 'array', 'null'],
  properties: { a: number, b: number },
  items: number,
};
const NESTED = { '/s/in/p': 1, '/s/t/u': 2, '/s/b': 3 };
const FILLED = { b: 3, in: { p: 1 }, t: { u: 2 } };

/** Every output is the answer of the Lean model. */
it.each<WriteCase>([
  ['one object in another', { s: wide }, {}, NESTED, { s: FILLED }],
  ['objects over a null', { s: nullable }, { s: null }, NESTED, { s: FILLED }],
  [
    'nothing over a null that the load brought',
    { s: nullable },
    { s: null },
    NESTED,
    { s: null },
    'load',
  ],
  [
    'an object that a later entry replaces',
    { s: wide },
    {},
    [
      ['/s/a', 1],
      ['/s', { b: 2 }],
      ['/s/in/p', 3],
    ],
    { s: { b: 2, in: { p: 3 } } },
  ],
  [
    'an object after a clear, with nothing of the one before',
    { s: wide },
    { s: { a: 1, b: 2, t: 3 } },
    { '/s': undefined, '/s/a': 4 },
    { s: { a: 4 } },
  ],
  [
    'an object in the place of a null where a list could be',
    { s: either },
    { s: null },
    { '/s/a': 2 },
    { s: { a: 2 } },
  ],
  [
    'an object in the place of a list, without its written row',
    { s: either },
    { s: [1, 2] },
    { '/s/0': 9, '/s/a': 2 },
    { s: { a: 2 } },
  ],
  [
    'nothing in the place of a list that the load brought',
    { s: either },
    { s: [1, 2] },
    { '/s/a': 2 },
    { s: [1, 2] },
    'load',
  ],
])('a write below a place without its container makes %s', settleWrite);

/** `s` holds `in`, which holds a list of `s`: `in` refers back and has no field until it opens. */
const ring = {
  type: ['object', 'null'],
  properties: {
    in: {
      type: 'object',
      properties: {
        p: number,
        kids: { type: 'array', items: { $ref: '#/properties/s' } },
      },
    },
  },
};
it.each<WriteCase>([
  [
    'a field',
    { s: ring },
    { s: null },
    { '/s/in/p': 5 },
    { s: { in: { p: 5 } } },
  ],
  [
    'a list',
    { s: ring },
    { s: null },
    { '/s/in/p': 5, '/s/in/kids': [{ in: { p: 2 } }] },
    { s: { in: { p: 5, kids: [{ in: { p: 2 } }] } } },
  ],
  [
    'a key',
    { s: ring },
    { s: null },
    { '/s/in/z': 5 },
    { s: { in: { z: 5 } } },
  ],
])(
  'a write below a recursion that has not opened gives %s its value when it opens',
  settleWrite,
);

/** The model has no name that is a number, so the form without the recursion says what is right. */
it.each([
  ['declares', '0'],
  ['does not declare', '1'],
])(
  'a number that an object %s is its key below a recursion that has not opened',
  (_, name) => {
    const settle = (items: object) => {
      const o = { type: 'object', properties: { 0: number } };
      const properties = { o, kids: { type: 'array', items } };
      const s = {
        type: ['object', 'null'],
        properties: { in: { type: 'object', properties } },
      };
      return fireHandler({ s }, { s: null }, { ['/s/in/o/' + name]: 5 }).output;
    };
    const output = { s: { in: { o: { [name]: 5 } } } };
    expect(settle(number)).toEqual(output);
    expect(settle({ $ref: '#/properties/s' })).toEqual(output);
  },
);

it.each([
  ['a list', rows, { '/s/0/a': 1 }, []],
  ['a list where an object could be', either, { '/s/0': 1 }, []],
  [
    'an object after a list without a position',
    either,
    { '/s/0': 1, '/s/a': 2 },
    { a: 2 },
  ],
])('a position over nothing makes %s and is reported', (_, s, write, value) => {
  const { root, error } = fireHandler({ s }, {}, write);
  expect(root.find('/s')!.value).toEqual(value);
  expect(error).toMatchObject({ code: FormErrorCode.InjectTargetMissing });
});

it.each([
  ['a field', { '/s/in/p': undefined }, '/s/in'],
  ['a key', { '/s/t': undefined }, '/s'],
])('an entry that clears %s makes the objects on its way', (_, write, made) => {
  const { root } = fireHandler({ s: nullable }, { s: null }, write);
  expect(root.find(made)!.value).toEqual({});
});

/** The list ends as if the object were given whole, so its protected rows keep it. */
it('a name over a list whose rows have their defaults leaves the list', () => {
  const s = {
    type: ['object', 'array'],
    properties: { a: number },
    items: { ...number, default: 6 },
  };
  const inject = (value: unknown) => (value === 1 ? { '/s/a': 2 } : undefined);
  const next = { ...number, controls: { inject } };
  const { root } = fireHandler({ next, s }, {}, { '/s': [1, 2], '/next': 1 });
  expect(root.find('/s')!.value).toEqual([6, 6]);
});

/** The fields of a recursive object below a null are not laid out, so its names are told apart when it appears. */
it('a path below a null row makes a recursive object that is not laid out yet', () => {
  const kids = {
    type: ['object', 'null'],
    properties: { v: number, wrap: { $ref: '#/$defs/other' } },
  };
  const other = {
    type: ['object', 'null'],
    properties: { k: number, kids: { type: 'array', items: kids } },
  };
  const write = { '/s/kids/0/wrap/k': 5, '/s/kids/0/wrap/t': 6 };
  const { root, error } = fireHandler(
    { s: { $ref: '#/$defs/other' } },
    { s: { kids: [null] } },
    write,
    'write',
    { other },
  );
  expect(error).toBeUndefined();
  const value = { kids: [{ wrap: { k: 5, t: 6 } }] };
  expect(root.find('/s')!.value).toEqual(value);
  expect(root.find('/s/kids/0/wrap/k')!.value).toBe(5);
});
