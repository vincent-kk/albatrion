import { describe, expect, it } from 'vitest';

import { fireHandler } from './fixtures/fireHandler';

const number = { type: 'number' };
const row = { type: 'object', properties: { a: number } };
const listOf = (items?: object) => ({ type: 'array', ...(items && { items }) });

/** Let `go` give `/s` a value and let the handler of the next wave write, while the rows inside have not appeared yet. */
const meet = (s: object, given: unknown, write: object) => {
  const inject = (value: unknown) => (value === 1 ? write : undefined);
  const form = fireHandler(
    { next: { ...number, controls: { inject } }, s },
    {},
    { '/s': given, '/next': 1 },
  );
  expect(form.error).toBeUndefined();
  const { next: _, ...output } = form.output;
  return output;
};

/** Every output is the answer of the Lean model. */
describe('a write to a row that has its value and has not appeared yet', () => {
  it.each<[string, object, unknown, object, unknown]>([
    [
      'adds a name',
      listOf(listOf(row)),
      [[{}]],
      { '/s/0/0/t': 9 },
      [[{ t: 9 }]],
    ],
    [
      'adds only what the row does not have',
      listOf(listOf(row)),
      [[{ a: 1, t: { u: 1 } }]],
      { '/s/0/0': { a: 5, t: { u: 5, v: 6 }, w: 7 } },
      [[{ a: 1, t: { u: 1, v: 6 }, w: 7 }]],
    ],
    [
      'finds the positions of a list in the row',
      listOf(listOf(row)),
      [[{ t: [{}] }]],
      { '/s/0/0/t/0/v': 9 },
      [[{ t: [{ v: 9 }] }]],
    ],
    [
      'takes nothing away',
      listOf(listOf(row)),
      [[{ a: 1, t: 2 }]],
      { '/s/0/0': undefined },
      [[{ a: 1, t: 2 }]],
    ],
    [
      'adds a name to a row of a list in an object',
      listOf({ type: 'object', properties: { l: listOf(row) } }),
      [{ l: [{ t: 1 }] }],
      { '/s/0/l/0/u': 2 },
      [{ l: [{ t: 1, u: 2 }] }],
    ],
    [
      'changes a row of a list without items, which is no field',
      listOf(listOf()),
      [[7, { u: 1 }]],
      { '/s/0': [8, { u: 2, v: 3 }] },
      [[8, { u: 2, v: 3 }]],
    ],
  ])('%s', (_, s, given, write, output) => {
    expect(meet(s, given, write)).toEqual({ s: output });
  });
});

/** The rows of a list appear a step after it, so a list that waits holds rows that wait longer. */
describe('a list that waits to appear keeps its length', () => {
  const numbers = listOf(listOf(listOf(number)));
  const rows = listOf(listOf(listOf(row)));
  const inRows = listOf(
    listOf({ type: 'object', properties: { l: listOf(row) } }),
  );
  it.each<[string, object, unknown, object, unknown]>([
    [
      'and its rows follow the list given around it',
      rows,
      [[[{ a: 4, t: 1 }]]],
      { '/s/0': [[{ t: 2 }]] },
      [[[{ t: 2 }]]],
    ],
    [
      'and a row the list given around it lacks has no value',
      numbers,
      [[[4, 5]]],
      { '/s': [[[7]]] },
      [[[7, undefined]]],
    ],
    [
      'also inside a row, where its rows follow the list given around both',
      inRows,
      [[{ l: [{ a: 1 }] }]],
      { '/s': [[{ l: [{ t: 2 }] }]] },
      [[{ l: [{ t: 2 }] }]],
    ],
    [
      'also inside a row, with its rows when only that row is written',
      inRows,
      [[{ l: [{ a: 1 }] }]],
      { '/s/0/0': { l: [{ t: 2 }] } },
      [[{ l: [{ a: 1 }] }]],
    ],
    [
      'and adds to rows that are no fields what they do not have',
      listOf(listOf(listOf())),
      [[[7, { u: 1 }]]],
      { '/s/0/0': [8, { u: 2, v: 3 }] },
      [[[7, { u: 1, v: 3 }]]],
    ],
    [
      'and its rows when only the list itself is written',
      numbers,
      [[[4, 5]]],
      { '/s/0/0': [7] },
      [[[4, 5]]],
    ],
    [
      'and its rows when a name inside one is written',
      rows,
      [[[{ a: 4 }]]],
      { '/s/0/0/0/t': 7 },
      [[[{ a: 4 }]]],
    ],
  ])('%s', (_, s, given, write, output) => {
    expect(meet(s, given, write)).toEqual({ s: output });
  });
});

describe('a row that appears with a default object', () => {
  const s = listOf({ ...row, default: {} });
  it('keeps the names a handler gave it', () => {
    expect(meet(s, [{ t: 5, a: 4 }], {})).toEqual({ s: [{ a: 4, t: 5 }] });
  });
  it('leaves those names open to a later handler', () => {
    const output = meet(s, [{ t: 5 }], { '/s/0/t': 6 });
    expect(output).toEqual({ s: [{ t: 6 }] });
  });
});
