import { describe, expect, it } from 'vitest';

import {
  type FieldNode,
  SetValueOption,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { fireHandler } from './fixtures/fireHandler';

const number = { type: 'number' };
const row = { type: 'object', properties: { a: number } };
const list = { type: 'array', items: row };
const plain = { type: 'array' };
const either = {
  type: ['object', 'array'],
  properties: { a: number },
  items: number,
};
const nullable = { type: ['object', 'null'], properties: { in: row } };

type Case = [
  title: string,
  properties: Readonly<Record<string, unknown>>,
  initial: object,
  write: Readonly<Record<string, unknown>>,
  output: object,
  missing?: string,
];

/** Every output is the answer of the Lean model, which protects once, after the last entry. */
describe('an entry that meets what an earlier entry of the wave proposed, while the load protects its data', () => {
  it.each<Case>([
    [
      'finds no row in a list given shorter, though the loaded row stays',
      {},
      { rows: [{}] },
      { '/rows': [], '/rows/0/v': 5 },
      { rows: [{}] },
      '/rows/0/v',
    ],
    [
      'finds the row of a list given longer, though protection keeps it out',
      {},
      { rows: [] },
      { '/rows': [{}], '/rows/0/v': 5 },
      { rows: [] },
    ],
    [
      'finds no second row, and its sibling is still written',
      {},
      { rows: [1, { a: 1 }] },
      { '/rows': [4], '/rows/1/v': 7, '/k': 6 },
      { rows: [1, { a: 1 }], k: 6 },
      '/rows/1/v',
    ],
    [
      'finds no row in a declared list given shorter',
      { rows: list },
      { rows: [{ a: 1 }, { a: 2 }] },
      { '/rows': [{ a: 4 }], '/rows/1/t': 5 },
      { rows: [{ a: 1 }, { a: 2 }] },
      '/rows/1/t',
    ],
    [
      'finds no row in a list without items given shorter',
      { rows: plain },
      { rows: [1, { u: 1 }] },
      { '/rows': [4], '/rows/1/t': 5 },
      { rows: [1, { u: 1 }] },
      '/rows/1/t',
    ],
    [
      'goes into the list that was given in the place of a loaded object',
      { u: either },
      { u: { a: 1, t: 2 } },
      { '/u': [5, 6], '/u/0': 9 },
      { u: { a: 1, t: 2 } },
    ],
    [
      'adds a name beside loaded ones after the object was cleared',
      { box: row },
      { box: { a: 1, t: { u: 1 } } },
      { '/box': undefined, '/box/t/v': 5 },
      { box: { a: 1, t: { u: 1, v: 5 } } },
    ],
    [
      'adds nothing below a loaded null',
      { box: nullable },
      { box: null },
      { '/box': { t: 1 }, '/box/in/a': 5, '/box/in/t/u': 6 },
      { box: null },
    ],
    [
      'adds a key beside declared fields that stay',
      { box: { type: 'object', properties: { a: number, b: number } } },
      { box: { a: 1 } },
      { '/box/a': 5, '/box/t': 6, '/box/b': 7 },
      { box: { a: 1, b: 7, t: 6 } },
    ],
  ])('%s', (_, properties, initial, write, output, missing) => {
    const form = fireHandler(properties, initial, write, 'load');
    expect(form.output).toEqual(output);
    if (missing === undefined) expect(form.error).toBeUndefined();
    else
      expect(form.error).toMatchObject({
        code: FormErrorCode.InjectTargetMissing,
        details: { sourcePath: '/go', cause: missing },
      });
  });
});

describe('the requests of one wave', () => {
  const open = (
    properties: Readonly<Record<string, unknown>>,
    initial: object,
  ) => {
    const root = buildFieldNodeTree({
      jsonSchema: { type: 'object', properties } as any,
      defaultValue: initial,
    }) as unknown as FieldNode;
    mountFieldNode(root);
    return root;
  };
  const at1 = (write: Readonly<Record<string, unknown>>) => ({
    ...number,
    controls: {
      inject: (value: unknown) => (value === 1 ? write : undefined),
    },
  });

  it('meet across handlers, in the order the fields are declared', () => {
    const root = open(
      {
        one: at1({ '/rows': [{ a: 1 }, { a: 2 }] }),
        two: at1({ '/rows/1/a': 5, '/rows/1/t': 6 }),
        rows: list,
      },
      {},
    );
    root.setValue({ two: 1, one: 1 });
    expect(root.find('/rows')!.outputValue).toEqual([{ a: 1 }, { a: 5, t: 6 }]);
  });

  it('find what a later write put around an address, not what an earlier one put there', () => {
    const root = open(
      {
        one: at1({ '/o/p': { x: 9 } }),
        two: at1({ '/o': { p: [4] }, '/o/p/x': 9 }),
        o: { type: 'object', properties: { p: { properties: {} } } },
      },
      { o: { p: { k: 4 } } },
    );
    expect(() =>
      root.setValue({ one: 1, two: 1 }, SetValueOption.Merge),
    ).toThrow(
      expect.objectContaining({ code: FormErrorCode.InjectTargetMissing }),
    );
    expect(root.find('/o')!.outputValue).toEqual({ p: [4] });
  });

  it('report each handler for its own entry when another one took the row away', () => {
    const root = open(
      { one: at1({ '/rows': [] }), two: at1({ '/rows/0/a': 5 }), rows: list },
      { rows: [{ a: 1 }] },
    );
    expect(() =>
      root.setValue({ one: 1, two: 1 }, SetValueOption.Merge),
    ).toThrow(
      expect.objectContaining({
        code: FormErrorCode.InjectTargetMissing,
        details: expect.objectContaining({ sourcePath: '/two' }),
      }),
    );
    expect(root.find('/rows')!.value).toEqual([]);
  });

  /** The formulas come first, so what a handler gives in the same wave wins, and a row it takes away stays away. */
  it.each([
    ['at the field', { '/rows/0/a': 9 }, [{ a: 9 }, { a: 2 }]],
    ['at the row', { '/rows/0': { t: 5 } }, [{ t: 5 }, { a: 2 }]],
    ['beside the field', { '/rows/0/t': 5 }, [{ a: 2, t: 5 }, { a: 2 }]],
    ['at the list, given shorter', { '/rows': [{ t: 5 }] }, [{ t: 5 }]],
  ])('hold the results of formulas and then a write %s', (_, write, rows) => {
    const a = { ...number, controls: { derived: '/go * 2' } };
    const root = open(
      {
        go: at1(write),
        rows: { type: 'array', items: { type: 'object', properties: { a } } },
      },
      { rows: [{ a: 1 }, { a: 1 }] },
    );
    root.find('/go')!.setValue(1);
    expect(root.find('/rows')!.outputValue).toEqual(rows);
  });
});

/** `go` returns the entries at 1; the load data has `a` 2. */
describe('a return that contains itself', () => {
  const cycle: Record<string, unknown> = {};
  cycle.self = cycle;
  it.each([
    ['', { '/a': 3, '/t': cycle }],
    [
      ' and names a missing position first',
      { '/rows/9/a': 3, '/a': 3, '/t': cycle },
    ],
  ])(
    'is refused as a whole, also when an entry before is good%s',
    (_, write) => {
      const { root, output, error } = fireHandler(
        { a: number, rows: list },
        { a: 2, rows: [{ a: 1 }] },
        write,
      );
      expect(error).toMatchObject({ code: FormErrorCode.ExpressionThrew });
      expect(output).toEqual({ a: 2, rows: [{ a: 1 }] });
      root.find('/go')!.setValue(0);
      expect(root.find('/a')!.value).toBe(2);
    },
  );
});
