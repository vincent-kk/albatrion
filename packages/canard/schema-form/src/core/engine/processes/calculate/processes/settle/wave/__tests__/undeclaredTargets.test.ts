import { describe, expect, it } from 'vitest';

import { SetValueOption } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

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
describe('a handler that writes where no declaration gives a field', () => {
  describe('a name no declaration gives', () => {
    it.each<Case>([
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
    ])('%s', settle);
  });

  describe('a path below such a name', () => {
    it.each<Case>([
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
    ])('%s', settle);
  });

  describe('a path below a field that holds no fields', () => {
    it.each<Case>([
      [
        'gives a number an object, which it does not read',
        { a: number },
        { a: 1 },
        { '/a/t': 5 },
        {},
      ],
      [
        'gives a list an object, which it does not read',
        {
          rows: {
            type: 'array',
            items: { type: 'object', properties: { a: number } },
          },
        },
        { rows: [{ a: 1 }] },
        { '/rows/t': 5 },
        {},
      ],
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
    ])('%s', settle);
  });

  describe('a value an earlier entry of the return gave', () => {
    it.each<Case>([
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
    ])('%s', settle);
  });

  describe('what the load brought', () => {
    it.each<Case>([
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
    ])('%s', settle);
  });

  describe('a field that takes an object and a list', () => {
    it.each<Case>([
      [
        'turns to the kind that declares the name',
        {
          u: {
            type: ['object', 'array'],
            properties: { a: number },
            items: number,
          },
        },
        { u: [1, 2] },
        { '/u/a': 5 },
        { u: { a: 5 } },
      ],
      [
        'turns to an object for a name neither declares',
        {
          u: {
            type: ['object', 'array'],
            properties: { a: number },
            items: number,
          },
        },
        { u: [1, 2] },
        { '/u/t': 5 },
        { u: { t: 5 } },
      ],
    ])('%s', settle);
  });
});

describe('a handler that writes to a position a list does not have', () => {
  const rows = {
    rows: {
      type: 'array',
      items: { type: 'object', properties: { a: number } },
    },
  };
  const one = { rows: [{ a: 1 }] };

  it.each<Case>([
    ['a declared field of a row', rows, one, { '/rows/3/a': 5 }, one],
    [
      'a name no declaration gives in a row',
      rows,
      one,
      { '/rows/3/t': 5 },
      one,
    ],
    ['a whole row', rows, one, { '/rows/1': { a: 5 } }, one],
    ['a row of a list without a value', rows, {}, { '/rows/0/a': 5 }, {}],
    [
      'a row of a list without items',
      { rows: { type: 'array' } },
      { rows: [1] },
      { '/rows/1': 5 },
      { rows: [1] },
    ],
    [
      'a position of a list nobody declares',
      {},
      { x: [1] },
      { '/x/1/t': 5 },
      { x: [1] },
    ],
    [
      'a position where nobody declares anything',
      {},
      {},
      { '/x/0': 5 },
      { x: [] },
    ],
    [
      'a position of a field that takes an object and a list and has neither',
      {
        u: {
          type: ['object', 'array'],
          properties: { a: number },
          items: number,
        },
      },
      {},
      { '/u/0': 5 },
      {},
    ],
    [
      'a row an earlier entry took away',
      rows,
      one,
      { '/rows': [], '/rows/0/a': 5 },
      {},
    ],
    [
      'a row a later entry adds',
      rows,
      one,
      { '/rows/1/a': 5, '/rows': [{ a: 7 }, { a: 8 }] },
      { rows: [{ a: 7 }, { a: 8 }] },
    ],
  ])(
    'has no effect there and names the address: %s',
    (_, properties, initial, write, output) => {
      const form = fireHandler(properties, initial, write);
      const [pointer] = Object.keys(write).filter((to) => /\d/.test(to));
      expect(form.output).toEqual(output);
      expect(form.error).toMatchObject({
        code: FormErrorCode.InjectTargetMissing,
        details: { path: pointer, sourcePath: '/go', cause: pointer },
      });
    },
  );

  it('still applies the other entries of the return and keeps the input', () => {
    const { root, error } = fireHandler(rows, one, {
      '/rows/5/a': 5,
      '/rows/0/a': 6,
      '/rows/6/t': 5,
      '/t': 7,
    });
    expect(root.outputValue).toEqual({ go: 1, rows: [{ a: 6 }], t: 7 });
    expect(error.details).toMatchObject({ path: '/rows/5/a' });
  });

  it('is asked when the entry is written, so an earlier entry can add the row', () => {
    const { output, error } = fireHandler(rows, one, {
      '/rows': [{ a: 1 }, { a: 2 }, { a: 3 }],
      '/rows/2/a': 5,
      '/rows/1/t': 6,
    });
    expect(error).toBeUndefined();
    expect(output).toEqual({ rows: [{ a: 1 }, { a: 2, t: 6 }, { a: 5 }] });
  });

  it('is not reported where protected data keeps the row away', () => {
    const { output, error } = fireHandler(
      rows,
      one,
      { '/rows': [{ a: 7 }, { a: 8 }], '/rows/1/a': 5 },
      'load',
    );
    expect(error).toBeUndefined();
    expect(output).toEqual(one);
  });
});

describe('a decimal name', () => {
  // The model tool cannot spell such a key, so these follow the decision that the value standing there tells.
  it.each<Case>([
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
      'is a position where a list stands',
      {},
      { x: [1, 2] },
      { '/x/1': 5 },
      { x: [1, 5] },
    ],
  ])('%s', settle);
});

describe('a key a handler wrote', () => {
  const box = { type: 'object', properties: { a: number } };

  it.each([{}, { additionalProperties: false }])(
    'is in the source and the extras of its object as if the caller had merged it, with %o',
    (closed) => {
      const properties = { box: { ...box, ...closed } };
      const { root } = fireHandler(
        properties,
        { box: { a: 1 } },
        { '/box/t': 5 },
      );
      const { root: merged } = fireHandler(
        properties,
        { box: { a: 1 } },
        undefined,
      );
      merged.setValue({ box: { t: 5 } }, SetValueOption.Merge);
      const [written, given] = [root, merged].map((form) => form.find('/box')!);
      expect(written.outputValue).toEqual({ a: 1, t: 5 });
      expect(written.source).toEqual(given.source);
      expect(written.extras).toEqual({ t: 5 });
      expect(given.extras).toEqual({ t: 5 });
      expect(root.find('/box/t')).toBeNull();
    },
  );

  it('is read by a formula and by the handler of its object in the next wave', () => {
    const seen: unknown[] = [];
    const inject = (value: unknown) => void seen.push(value);
    const { output } = fireHandler(
      {
        before: { ...number, controls: { derived: '/box/t + 1' } },
        box: { ...box, controls: { inject } },
        after: { ...number, controls: { derived: '/box/t * 2' } },
      },
      { box: { a: 1 } },
      { '/box/t': 5 },
    );
    expect(output).toEqual({ before: 6, box: { a: 1, t: 5 }, after: 10 });
    expect(seen).toEqual([{ a: 1 }, { a: 1, t: 5 }]);
  });

  it('gives an object without a value an empty one when only a clearing reaches it', () => {
    const { root } = fireHandler({ box }, {}, { '/box/t': undefined });
    expect(root.find('/box')!.value).toEqual({});
  });

  it('can change again beside what the load brought, while the load settles', () => {
    const properties = {
      box,
      then: {
        ...number,
        controls: {
          inject: (value: unknown) =>
            value === 1 ? { '/box/t/v': 6, '/box/t/u': 6 } : undefined,
        },
      },
    };
    const { output } = fireHandler(
      properties,
      { box: { t: { u: 1 } } },
      { '/box/t/v': 5, '/then': 1 },
      'load',
    );
    expect(output).toEqual({ box: { t: { u: 1, v: 6 } }, then: 1 });
  });

  it('changes nothing when it is written with the value it has', () => {
    const { root } = fireHandler(
      { box },
      { box: { a: 1, t: { u: 5 } } },
      { '/box/t': { u: 5 }, '/box/t/u': 5 },
    );
    const { root: other } = fireHandler(
      { box },
      { box: { a: 1, t: { u: 5 } } },
      undefined,
    );
    expect(root.find('/box')!.revision()).toBe(other.find('/box')!.revision());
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
