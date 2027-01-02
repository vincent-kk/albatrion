import { expect, it, vi } from 'vitest';

import { createDispatchTree } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import { FieldNodeWriteKind } from '@/schema-form/core/engine/foundations/types/value';
import { FieldNodeEventType } from '@/schema-form/core/engine/structures/record';

import { dispatchMount } from '../utils/entry/dispatchMount';
import { dispatchWriteInput } from '../utils/entry/dispatchWriteInput';
import { subscribeFieldNode } from '../utils/read/subscribeFieldNode';
import { getDispatchChild } from './fixtures/getDispatchChild';

type Schema = Parameters<typeof createDispatchTree>[0];

const number = { type: 'number' };
const when = (active: string, schema: object = {}) => ({
  ...schema,
  controls: { active },
});
const double = { ...number, controls: { derived: '../from * 2' } };
const pair = { type: 'object', properties: { from: number, to: double } };
const list = { type: 'array', items: pair };
const form = (properties: object, more: object = {}) =>
  ({
    type: 'object',
    properties: { on: number, ...properties },
    ...more,
  }) as Schema;

/** A field that a rule calculates tells an automatic source, whatever chooses its declarations. */
it.each<[string, Schema, unknown, readonly string[]]>([
  ['an object', form({ at: pair }), { from: 1 }, ['at']],
  ['a row', form({ at: list }), [{ from: 1 }], ['at', '0']],
  [
    'a row of a list with a condition',
    form({ at: when('../on === 1', list) }),
    [{ from: 1 }],
    ['at', '0'],
  ],
  [
    'an object of a piece with a condition',
    form({}, { allOf: [when('./on === 1', { properties: { at: pair } })] }),
    { from: 1 },
    ['at'],
  ],
  [
    'a row that two pieces declare',
    form(
      {},
      {
        allOf: ['./on === 1', './on > 0'].map((active) =>
          when(active, { properties: { at: list } }),
        ),
      },
    ),
    [{ from: 1 }],
    ['at', '0'],
  ],
])(
  'EVENT-014 delivers the automatic source for a calculated field of %s',
  (_, schema, at, path) => {
    const { root } = createDispatchTree(schema);
    dispatchMount(root, { on: 1, at });
    const holder = path.reduce(getDispatchChild, root);
    const listener = vi.fn();
    subscribeFieldNode(getDispatchChild(holder, 'to'), listener);
    dispatchWriteInput(getDispatchChild(holder, 'from'), 4);
    expect(getDispatchChild(holder, 'to').__value__).toBe(8);
    expect(
      listener.mock.calls[0][0].options[FieldNodeEventType.UpdateValue],
    ).toEqual({ source: FieldNodeWriteKind.Automatic });
  },
);

it('EVENT-014 delivers no automatic source where the last formula in effect is blank', () => {
  const { root } = createDispatchTree(
    form(
      { from: number, to: double },
      {
        allOf: [
          when('./on === 1', {
            properties: { to: { controls: { derived: '' } } },
          }),
        ],
      },
    ),
  );
  dispatchMount(root, { on: 1, from: 1, to: 3 });
  const to = getDispatchChild(root, 'to');
  const listener = vi.fn();
  subscribeFieldNode(to, listener);
  dispatchWriteInput(root, { on: 1, from: 1, to: 5 });
  expect(to.__value__).toBe(5);
  expect(
    listener.mock.calls[0][0].options[FieldNodeEventType.UpdateValue]?.source,
  ).not.toBe(FieldNodeWriteKind.Automatic);
});
