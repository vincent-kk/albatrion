import { describe, it } from 'vitest';

import { type WriteCase, settleWrite } from './fixtures/settleWrite';

const number = { type: 'number' };

/** Every output is the answer of the Lean model. */
describe('a handler that writes where no declaration gives a field', () => {
  describe('a name no declaration gives', () => {
    it.each<WriteCase>([
      ['becomes a key of the form', {}, {}, { '/t': 5 }, { t: 5 }],
      [
        'becomes a key of an object',
        { box: { type: 'object', properties: { a: number } } },
        { box: { a: 1 } },
        { '/box/t': 5 },
        { box: { a: 1, t: 5 } },
      ],
      [
        'gives an object without a value one',
        { box: { type: 'object', properties: { a: number } } },
        {},
        { '/box/t': 5 },
        { box: { t: 5 } },
      ],
      [
        'replaces a null the object accepts',
        { box: { type: ['object', 'null'], properties: { a: number } } },
        { box: null },
        { '/box/t': 5 },
        { box: { t: 5 } },
      ],
      [
        'becomes a key of a row',
        {
          rows: {
            type: 'array',
            items: { type: 'object', properties: { a: number } },
          },
        },
        { rows: [{ a: 1 }, { a: 2 }] },
        { '/rows/1/t': 5 },
        { rows: [{ a: 1 }, { a: 2, t: 5 }] },
      ],
      [
        'becomes a key of a place of a tuple',
        {
          rows: {
            type: 'array',
            prefixItems: [{ type: 'object', properties: { a: number } }],
            items: number,
          },
        },
        { rows: [{ a: 1 }, 2] },
        { '/rows/0/t': 5 },
        { rows: [{ a: 1, t: 5 }, 2] },
      ],
      [
        'takes the place of the value it had',
        { box: { type: 'object', properties: { a: number } } },
        { box: { a: 1, t: { u: 1 } } },
        { '/box/t': [7] },
        { box: { a: 1, t: [7] } },
      ],
      [
        'leaves the object when it is cleared',
        { box: { type: 'object', properties: { a: number } } },
        { box: { a: 1, t: 3 } },
        { '/box/t': undefined },
        { box: { a: 1 } },
      ],
      [
        'gives an object without a value an empty one when it is cleared',
        { box: { type: 'object', properties: { a: number } } },
        {},
        { '/box/t': undefined },
        {},
      ],
      [
        'stays beside a field of the same return',
        { box: { type: 'object', properties: { a: number } } },
        { box: { a: 1 } },
        { '/box/a': 7, '/box/t': 5 },
        { box: { a: 7, t: 5 } },
      ],
      [
        'holds the later of two values',
        { box: { type: 'object', properties: { a: number } } },
        { box: { a: 1 } },
        { '/box/t': 5, './../box/t': 6 },
        { box: { a: 1, t: 6 } },
      ],
    ])('%s', settleWrite);
  });

  describe('a path below such a name', () => {
    it.each<WriteCase>([
      [
        'makes the objects on its way',
        {},
        {},
        { '/x/y/z': 5 },
        { x: { y: { z: 5 } } },
      ],
      [
        'changes one name of an object',
        { box: { type: 'object', properties: { a: number } } },
        { box: { t: { u: 1, w: 2 } } },
        { '/box/t/u': 5 },
        { box: { t: { u: 5, w: 2 } } },
      ],
      [
        'takes one name of an object away',
        { box: { type: 'object', properties: { a: number } } },
        { box: { t: { u: 1, w: 2 } } },
        { '/box/t/u': undefined },
        { box: { t: { w: 2 } } },
      ],
      [
        'replaces a number by an object',
        { box: { type: 'object', properties: { a: number } } },
        { box: { t: 3 } },
        { '/box/t/u': 5 },
        { box: { t: { u: 5 } } },
      ],
      [
        'changes one position of a list',
        {},
        { x: [1, 2] },
        { '/x/1': 5 },
        { x: [1, 5] },
      ],
      [
        'goes on inside a position of a list',
        {},
        { x: [{ u: 1 }, 2] },
        { '/x/0/v': 5 },
        { x: [{ u: 1, v: 5 }, 2] },
      ],
    ])('%s', settleWrite);
  });
});

describe('a decimal name', () => {
  it.each<WriteCase>([
    [
      'is a key where an object stands',
      {},
      { x: { u: 1 } },
      { '/x/1': 5 },
      { x: { u: 1, 1: 5 } },
    ],
    [
      'is a key of a declared object',
      { box: { type: 'object', properties: { a: number } } },
      { box: { a: 1 } },
      { '/box/1': 5 },
      { box: { a: 1, 1: 5 } },
    ],
    [
      'is a key where a field that also takes a list holds an object',
      {
        u: {
          type: ['object', 'array'],
          properties: { a: number },
          items: number,
        },
      },
      { u: { a: 1 } },
      { '/u/1': 5 },
      { u: { a: 1, 1: 5 } },
    ],
    [
      'is a key of a declared object without a value',
      { box: { type: 'object', properties: { a: number } } },
      {},
      { '/box/1': 5 },
      { box: { 1: 5 } },
    ],
    ['is a key where nothing stands', {}, {}, { '/x/0': 5 }, { x: { 0: 5 } }],
    [
      'is a key where a field that also takes a list has no value',
      {
        u: {
          type: ['object', 'array', 'null'],
          properties: { a: number },
          items: number,
        },
      },
      { u: null },
      { '/u/0': 5 },
      { u: { 0: 5 } },
    ],
    [
      'is a position where a list stands',
      {},
      { x: [1, 2] },
      { '/x/1': 5 },
      { x: [1, 5] },
    ],
  ])('%s', settleWrite);
});
