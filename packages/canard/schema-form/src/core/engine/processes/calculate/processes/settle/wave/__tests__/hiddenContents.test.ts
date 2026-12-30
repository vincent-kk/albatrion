import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
/** `w` belongs to a fragment that applies while `m` is 1. */
const content = {
  type: 'object',
  properties: { m: number },
  allOf: [{ controls: { active: './m === 1' }, properties: { w: number } }],
} as const;
/** The data chooses the branch that declares `p`. */
const branch = {
  type: 'object',
  controls: { discriminator: 'kind' },
  oneOf: [{ properties: { kind: { ...number, const: 1 }, p: number } }],
} as const;
const shown = { active: '/on === 1' };
const list = (items: object, controls: object = shown) => ({
  type: 'array',
  items,
  controls,
});
/** A form that shows `c` as its declaration says. */
const holding = (c: object, extra: object = {}) =>
  ({
    type: 'object',
    properties: { on: number, c },
    ...extra,
  }) as AuthoredSchema;
const on: Input = { set: ['/on', 1] };

describe('contents that arrive while their object or list is hidden', () => {
  it.each<[string, object, (value: unknown) => unknown, string]>([
    ['an object', { ...content, controls: shown }, (value) => value, '/c/m'],
    ['a row', list(content), (value) => [value], '/c/0/m'],
  ])(
    'are keys of %s where only a fragment declares them',
    (_title, c, wrap, address) => {
      const load = (value: object, inputs: Input[]) =>
        replayInputs(holding(c), { c: wrap(value) }, inputs).outputs.slice(1);
      // The fragment takes the name without the value, at once or later.
      expect(load({ m: 1, w: 5 }, [on])).toEqual([
        { on: 1, c: wrap({ m: 1 }) },
      ]);
      expect(load({ m: 2, w: 5 }, [on, { set: [address, 1] }])).toEqual([
        { on: 1, c: wrap({ m: 2, w: 5 }) },
        { on: 1, c: wrap({ m: 1 }) },
      ]);
    },
  );

  it('stay with the object where the data chooses the branch that declares them', () => {
    const c = { ...branch, controls: { ...branch.controls, ...shown } };
    expect(replayInputs(holding(c), { c: { p: 5 } }, [on]).outputs[1]).toEqual({
      on: 1,
      c: { p: 5 },
    });
  });

  it('are keys of an inner row that a new row brings hidden', () => {
    const sub = list(content, { active: '/on !== 1' });
    const { outputs } = replayInputs(
      holding({
        type: 'array',
        items: { type: 'object', properties: { sub } },
      }),
      { c: [] },
      [
        { push: ['/c', { sub: [{ m: 2, w: 5 }] }] },
        { set: ['/c/0/sub/0/m', 1] },
      ],
    );
    expect(outputs.slice(1)).toEqual([
      { c: [{ sub: [{ m: 2, w: 5 }] }] },
      { c: [{ sub: [{ m: 1 }] }] },
    ]);
  });
});

describe('the rows of a list that the input opens', () => {
  const open = (items: object, row: object, extra?: object) =>
    replayInputs(holding(list(items), extra), {}, [
      { merge: { on: 1, c: [row] } },
    ]).outputs[1];

  it.each<[string, object, object]>([
    ['a condition', content, { m: 1, w: 5 }],
    ['a branch', branch, { kind: 1, p: 0 }],
    [
      'the condition of an inner list',
      {
        type: 'object',
        properties: { k: number, sub: list(content, { active: '../k === 1' }) },
      },
      { k: 1, sub: [{ m: 1, w: 5 }] },
    ],
    ['nothing: the name stays undeclared', content, { m: 2, w: 5 }],
  ])(
    'keep the values their own data shows through %s',
    (_title, items, row) => {
      expect(open(items, row)).toEqual({ on: 1, c: [row] });
    },
  );

  it('do not read a default that appears with the list', () => {
    const items = {
      type: 'object',
      properties: { m: number },
      allOf: [{ controls: { active: '/x === 1' }, properties: { w: number } }],
    };
    const x = { ...number, default: 1 };
    const extra = {
      allOf: [{ controls: { active: './on === 1' }, properties: { x } }],
    };
    expect(open(items, { m: 2, w: 5 }, extra)).toEqual({
      on: 1,
      x: 1,
      c: [{ m: 2 }],
    });
  });
});

describe('an inner list that is open at the position a new row takes', () => {
  it('shows its rows through their own data', () => {
    const sub = list(branch, { active: '../m !== 1' });
    const { outputs } = replayInputs(
      {
        type: 'array',
        items: { type: 'object', properties: { m: number, sub } },
      } as AuthoredSchema,
      [{}],
      [{ insert: ['', 0, { sub: [{ kind: 1, p: 0 }] }] }],
    );
    expect(outputs[1]).toEqual([{ sub: [{ kind: 1, p: 0 }] }, {}]);
  });
});

describe('contents that arrive while a type hides the rows or names that another declaration gives', () => {
  const when = (active: string, k: object) => ({
    controls: { active },
    properties: { k },
  });
  it.each<[string, object, object, unknown]>([
    ['rows', { items: number }, { type: 'object' }, [7, 8]],
    ['places', { prefixItems: [number] }, { type: ['object', 'null'] }, [7, 8]],
    ['names', { properties: { e: number } }, { type: 'array' }, { e: 7, z: 8 }],
  ])(
    'belong to the fields of these %s once the type leaves',
    (_, children, type, k) => {
      const pieces = [when('./on !== 2', children), when('./on === 1', type)];
      const leave: Input = { set: ['/on', 0] };
      for (const allOf of [pieces, [...pieces].reverse()]) {
        const schema = {
          type: 'object',
          properties: { on: number },
          allOf,
        } as AuthoredSchema;
        expect(replayInputs(schema, { on: 1, k }, [leave]).outputs).toEqual([
          { on: 1 },
          { on: 0, k },
        ]);
      }
    },
  );

  // Rows and names under conditions of two fields: the node is that of the first one, and no type hides what the second one gives.
  it.each<[string, object, object, unknown, unknown]>([
    [
      'an object',
      { items: number },
      { properties: { e: number } },
      { e: 7, z: 8 },
      { z: 8 },
    ],
    [
      'a list',
      { properties: { e: number } },
      { items: number },
      [7, 8],
      [undefined, undefined],
    ],
  ])(
    'show %s whole as long as the declaration that gives them applies',
    (_, first, second, k, own) => {
      const schema = {
        type: 'object',
        properties: { on: number, other: number },
        allOf: [when('./on === 1', first), when('./other === 1', second)],
      } as AuthoredSchema;
      const inputs: Input[] = [
        ['/on', 0],
        ['/on', 1],
        ['/other', 0],
        ['/other', 1],
      ].map(([path, value]) => ({ set: [path as string, value] }));
      expect(
        replayInputs(schema, { on: 1, other: 1, k }, inputs).outputs,
      ).toEqual([
        { on: 1, other: 1, k },
        // The first declaration left, and the fields of the second one show with their values.
        { on: 0, other: 1, k },
        { on: 1, other: 1, k },
        // Without the second one only what the container has itself is left.
        { on: 1, other: 0, k: own },
        { on: 1, other: 1, k },
      ]);
    },
  );

  it('return a name to its field after a plain object showed in between', () => {
    const schema = {
      type: 'object',
      properties: { on: number, other: number },
      allOf: [
        when('./on === 1', { items: number }),
        when('./on === 1', { properties: { e: number } }),
        when('./other === 1', { type: 'object' }),
      ],
    } as AuthoredSchema;
    const k = { e: 7 };
    const { outputs } = replayInputs(schema, { on: 1, other: 0, k }, [
      { set: ['/on', 0] },
      { set: ['/other', 1] },
      { set: ['/on', 1] },
    ]);
    expect(outputs).toEqual([
      { on: 1, other: 0, k },
      { on: 0, other: 0 },
      { on: 0, other: 1 },
      { on: 1, other: 1, k },
    ]);
  });

  // The piece of the object applied when the input arrived, so its fields received their values.
  it.each<[string, object, unknown]>([
    ['held nothing', { type: 'number' }, undefined],
    ['held a list', { type: 'number' }, [5]],
    ['held nothing, before null', { type: 'null' }, undefined],
  ])('keep a value that the input brings as it turns the object away: the field %s', (_, meanwhile, before) => {
    const schema = {
      type: 'object',
      properties: { on: number },
      allOf: [when('./on === 1', { type: 'object', properties: { e: number } }), when('./on === 0', meanwhile)],
    } as AuthoredSchema;
    const { outputs } = replayInputs(schema, { on: 1, ...(before !== undefined && { k: before }) }, [
      { merge: { k: { e: 7, z: 8 }, on: 0 } },
      { set: ['/on', 1] },
    ]);
    expect(outputs[2]).toEqual({ on: 1, k: { e: 7, z: 8 } });
  });
});
