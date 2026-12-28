import { describe, expect, it } from 'vitest';

import { fireHandler } from './fixtures/fireHandler';
import { type WriteCase, settleWrite } from './fixtures/settleWrite';

const number = { type: 'number' };

/** Every output is the answer of the Lean model. */
describe('a row no declaration makes a field, in a list a handler gives', () => {
  it.each<WriteCase>([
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
  ])('has its value %s', settleWrite);
});

/** A rule changes the rows it finds; only rows past the end are new. A position written after the list edits the proposal. */
describe('the rows of a list a handler writes', () => {
  const row = { type: 'object', properties: { a: number } };
  it.each<[string, unknown, object, isNew: boolean[]]>([
    [
      'given whole',
      { '/rows': [{ a: 7 }, { a: 8 }, { a: 9 }] },
      [{ a: 7 }, { a: 8 }, { a: 9 }],
      [false, false, true],
    ],
    [
      'given whole, then at a position',
      { '/rows': [{ a: 7 }, { a: 8 }, { a: 9 }], '/rows/2/a': 5 },
      [{ a: 7 }, { a: 8 }, { a: 5 }],
      [false, false, true],
    ],
    [
      'emptied, then given',
      [
        ['/rows', []],
        ['/rows', [{ a: 7 }, { a: 8 }]],
      ],
      [{ a: 7 }, { a: 8 }],
      [false, false],
    ],
    [
      'written at a position',
      { '/rows/1/a': 5, '/rows/0/t': 6 },
      [{ a: 1, t: 6 }, { a: 5 }],
      [false, false],
    ],
  ])('keep their nodes when %s', (_, write, output, isNew) => {
    const properties = { rows: { type: 'array', items: row } };
    const initial = { rows: [{ a: 1 }, { a: 2 }] };
    const { root } = fireHandler(properties, initial, write, 'none');
    const nodes = [0, 1].map((at) => root.find(`/rows/${at}`));
    const fields = [0, 1].map((at) => root.find(`/rows/${at}/a`));
    root.find('/go')!.setValue(1);
    expect(root.find('/rows')!.outputValue).toEqual(output);
    expect(
      isNew.map((_, at) => root.find(`/rows/${at}`) !== nodes[at]),
    ).toEqual(isNew);
    expect([0, 1].map((at) => root.find(`/rows/${at}/a`))).toEqual(fields);
  });
});

/** A value only a rule proposed is not protected when its field appears. Every output is the answer of the Lean model. */
describe('what a handler gave a field that appears', () => {
  const row = {
    type: ['object', 'null'],
    properties: { a: { ...number, default: 6 }, b: number },
  };
  const calculated = {
    type: ['object', 'null'],
    properties: { a: { ...number, controls: { derived: '/go * 2' } } },
  };
  const box = {
    type: 'object',
    properties: { p: number, l: { type: 'array', items: number } },
  };
  const both = { p: 2, l: [0] };
  it.each<[string, object, unknown, unknown, object]>([
    ['goes with its object', box, both, { '/s': undefined }, {}],
    ['goes with its list', box, both, { '/s/l': undefined }, { s: { p: 2 } }],
    ['shrinks', box, both, { '/s/l': [] }, { s: { p: 2 } }],
    [
      'keeps the default of a row beside it',
      { type: 'array', items: row },
      [{ a: 1, b: 2 }],
      { '/s': [] },
      { s: [{ a: 6 }] },
    ],
    [
      'can be a null, which a later row replaces',
      { type: 'array', items: row },
      [null, { b: 1 }],
      { '/s': [{ a: 4 }, { t: 5 }] },
      { s: [{ a: 4 }, { a: 6, t: 5 }] },
    ],
    [
      'can be a null, whose formula still runs once',
      { type: 'array', items: calculated },
      [null],
      {},
      { s: [{ a: 2 }] },
    ],
  ])('%s', (_, s, given, write, output) => {
    const inject = (value: unknown) => (value === 1 ? write : undefined);
    const { next: _next, ...settled } = fireHandler(
      { next: { ...number, controls: { inject } }, s },
      {},
      { '/s': given, '/next': 1 },
    ).output;
    expect(settled).toEqual(output);
  });
});

/** The small form of the long input in `discardLongInput.workload.test.ts`: the second row goes twice and comes back. */
it('a row a handler takes away and gives back in later waves shows its last value', () => {
  const inject = (value: number) =>
    value > 9
      ? undefined
      : {
          '../b': value,
          '../rows': value % 4 ? [{ k: value }, { k: 1 }] : [{ k: value }],
        };
  const a = { ...number, controls: { derived: '../on * (../b + 1)', inject } };
  const row = { type: 'object', properties: { k: number } };
  const properties = {
    on: number,
    a,
    b: number,
    rows: { type: 'array', items: row },
  };
  const initial = { on: 0, a: 0, b: 0, rows: [{ k: 0 }, { k: 0 }] };
  const { root } = fireHandler(properties, initial, {}, 'none');
  root.find('/on')!.setValue(1);
  expect(root.outputValue).toEqual({
    on: 1,
    a: 10,
    b: 9,
    rows: [{ k: 9 }, { k: 1 }],
  });
});
