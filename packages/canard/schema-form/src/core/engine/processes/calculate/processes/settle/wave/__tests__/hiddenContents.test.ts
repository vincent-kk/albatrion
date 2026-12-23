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
    'are the originals of the declared fields of %s',
    (_title, c, wrap, address) => {
      const load = (value: object, inputs: Input[]) =>
        replayInputs(holding(c), { c: wrap(value) }, inputs).outputs.slice(1);
      expect(load({ m: 1, w: 5 }, [on])).toEqual([
        { on: 1, c: wrap({ m: 1, w: 5 }) },
      ]);
      // A fragment that does not apply yet keeps the value for its field.
      expect(load({ m: 2, w: 5 }, [on, { set: [address, 1] }])).toEqual([
        { on: 1, c: wrap({ m: 2 }) },
        { on: 1, c: wrap({ m: 1, w: 5 }) },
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

  it('are the originals of an inner row that a new row brings hidden', () => {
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
      { c: [{ sub: [{ m: 2 }] }] },
      { c: [{ sub: [{ m: 1, w: 5 }] }] },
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
