import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
/** A list whose rows declare `v` only while `on` is 2. */
const inner = {
  type: 'array',
  items: {
    type: 'object',
    properties: { p: number },
    allOf: [{ controls: { active: '/on === 2' }, properties: { v: number } }],
  },
};
const form = (item: object) =>
  ({
    type: 'object',
    properties: {
      on: number,
      r: { type: 'array', items: { type: 'object', ...item } },
    },
  }) as unknown as AuthoredSchema;
const inputs: Input[] = [
  { push: ['/r', { k: 1, l: [{ p: 1, v: 6 }] }] },
  { set: ['/on', 2] },
];
const row = (value: object) => ({ r: [{ k: 1, l: [value] }] });

/** Every output is the answer of the Lean model. */
it('keeps an undeclared key in a list that a fragment of a new row declares', () => {
  const schema = form({
    properties: { k: number },
    allOf: [{ controls: { active: './k === 1' }, properties: { l: inner } }],
  });
  expect(replayInputs(schema, { r: [] }, inputs).outputs).toEqual([
    {},
    row({ p: 1, v: 6 }),
    { on: 2, ...row({ p: 1 }) },
  ]);
});

it('keeps the name for its field in a list that a condition of a new row hides at first', () => {
  const schema = form({
    properties: {
      k: number,
      l: { ...inner, controls: { active: '../k === 1' } },
    },
  });
  expect(replayInputs(schema, { r: [] }, inputs).outputs).toEqual([
    {},
    row({ p: 1 }),
    { on: 2, ...row({ p: 1, v: 6 }) },
  ]);
});

/** An object that declares `v` only in a fragment. */
const record = (active: string, extra: object = {}) => ({
  type: 'object',
  properties: { k: number, ...extra },
  allOf: [{ controls: { active }, properties: { v: number } }],
});
/** What a fragment of the row declares while `k` is 1. */
const whenOne = (properties: object) => ({
  properties: { k: number },
  allOf: [{ controls: { active: './k === 1' }, properties }],
});

/** Every output and value is the answer of the Lean model. */
describe('a new row whose inner conditions read what it brings', () => {
  const list = whenOne({ l: { type: 'array', items: record('./k === 1') } });
  const value = {
    k: 1,
    l: [
      { k: 0, v: 5 },
      { k: 1, v: 6 },
    ],
  };
  it.each<[string, Input]>([
    ['push', { push: ['/r', value] }],
    ['insertion over a row with a shorter list', { insert: ['/r', 0, value] }],
    ['whole write', { set: ['/r', [value]] }],
    ['merge', { merge: { r: [value] } }],
  ])('gives the inner field its value on a %s', (_title, input) => {
    const initial = { r: [{ k: 1, l: [{ k: 0 }] }] };
    const { root } = replayInputs(form(list), initial, [input]);
    const at = 'push' in input ? 1 : 0;
    expect((root.outputValue as { r: unknown[] }).r[at]).toEqual(value);
    expect(root.find(`/r/${at}/l/1/v`)?.value).toBe(6);
    expect(root.find(`/r/${at}/l/0/v`)).toBeNull();
  });

  it('gives a field of an object that a fragment declares its value', () => {
    const { root } = replayInputs(
      form(whenOne({ o: record('./k === 1') })),
      { r: [] },
      [{ push: ['/r', { k: 1, o: { k: 1, v: 6 } }] }],
    );
    expect(root.find('/r/0/o/v')?.value).toBe(6);
  });

  it('leaves a key to a row where a fragment of a hidden object offers no field', () => {
    const rows = (properties: object) => ({
      type: 'array',
      items: { type: 'object', properties },
    });
    const object = {
      type: 'object',
      properties: { k: number },
      allOf: [
        {
          controls: { active: './k === 1' },
          properties: { l: rows({ p: number, v: number }) },
        },
        {
          controls: { active: '/on !== 5' },
          properties: { l: rows({ p: number }) },
        },
      ],
      controls: { active: '../k === 1' },
    };
    const added = { k: 1, o: { k: 0, l: [{ p: 1, v: 6 }] } };
    const { outputs } = replayInputs(
      form({ properties: { k: number, o: object } }),
      { r: [] },
      [{ push: ['/r', added] }],
    );
    expect(outputs[1]).toEqual({ r: [added] });
  });
});
