import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../../../__tests__/fixtures/createDispatchTree';
import { restateVacantItems } from '../../../../../__tests__/fixtures/restateVacantItems';
import { step } from '../../../../../__tests__/step-reference/step';
import type { Schema, Value } from '../../../../../__tests__/step-reference/types';
import type { BlueprintSchema } from '../../../../../structures/blueprint';
import { FieldNodeEventType } from '../../../../../structures/record';
import {
  dispatchBatch,
  dispatchMount,
  dispatchPush,
  dispatchRemove,
  dispatchSetValue,
  dispatchWriteInput,
  readFieldNodeRevision,
} from '../../../../dispatch';

/** The refresh revision counts requests even when no input has subscribed yet. */
const refresh = FieldNodeEventType.RequestRefresh;

it.each([
  [
    'number items',
    { type: 'array', items: { type: 'number' } },
    [1, undefined],
  ],
  [
    'string items',
    { type: 'array', items: { type: 'string' } },
    ['a', undefined],
  ],
  [
    'explicit null beside an undefined item',
    { type: 'array', items: { type: 'number' } },
    [1, null, undefined],
  ],
  [
    'nested arrays',
    { type: 'array', items: { type: 'array', items: { type: 'number' } } },
    [[1, undefined]],
  ],
  [
    'an object containing an array',
    {
      type: 'object',
      properties: { list: { type: 'array', items: { type: 'number' } } },
    },
    { list: [1, undefined] },
  ],
] satisfies [string, BlueprintSchema & Schema, Value][])(
  'retains the input across repeated emissions with %s',
  (_, schema, value) => {
    const { root } = createDispatchTree(schema);
    dispatchMount(root, structuredClone(value));
    let reference = step(schema, undefined, { kind: 'load', value });
    expect(root.__outputValue__).toEqual(restateVacantItems(reference.readings).get('')?.output);

    const revision = readFieldNodeRevision(root, refresh);
    for (let write = 0; write < 3; write++) {
      dispatchWriteInput(root, structuredClone(value));
      reference = step(schema, reference.state, { path: '', value });
      expect(root.__outputValue__).toEqual(restateVacantItems(reference.readings).get('')?.output);
    }
    expect(readFieldNodeRevision(root, refresh)).toBe(revision);
  },
);

it('refreshes a whole-array editor when a caller replaces text with an empty item', () => {
  const schema = { type: 'array', items: { type: 'string' } } as const;
  const { root } = createDispatchTree(schema);
  const initial = ['first', 'before'];
  const text = ['first', 'typed'];
  dispatchMount(root, initial);
  const loaded = step(schema, undefined, { kind: 'load', value: initial });
  expect(root.__outputValue__).toEqual(restateVacantItems(loaded.readings).get('')?.output);

  const revision = readFieldNodeRevision(root, refresh);
  dispatchBatch(root, () => {
    dispatchWriteInput(root, text);
    const written = step(schema, loaded.state, { path: '', value: text });
    expect(root.__outputValue__).toEqual(restateVacantItems(written.readings).get('')?.output);
    dispatchSetValue(root.children![1], null);
    const cleared = step(schema, written.state, { path: '/1', value: null });
    expect(root.__outputValue__).toEqual(restateVacantItems(cleared.readings).get('')?.output);
  });
  expect(readFieldNodeRevision(root, refresh)).toBe(revision + 1);
});

it('refreshes an editor when its whole-array emission is overwritten', () => {
  const schema = { type: 'array', items: { type: 'number' } } as const;
  const { root } = createDispatchTree(schema);
  const value = [1, undefined];
  dispatchMount(root, value);
  const loaded = step(schema, undefined, { kind: 'load', value });
  expect(root.__outputValue__).toEqual(restateVacantItems(loaded.readings).get('')?.output);

  const revision = readFieldNodeRevision(root, refresh);
  dispatchBatch(root, () => {
    dispatchWriteInput(root, value);
    const emitted = step(schema, loaded.state, { path: '', value });
    expect(root.__outputValue__).toEqual(restateVacantItems(emitted.readings).get('')?.output);
    const replacement = [2, undefined];
    dispatchSetValue(root, replacement);
    const overwritten = step(schema, emitted.state, {
      path: '',
      value: replacement,
    });
    expect(root.__outputValue__).toEqual(restateVacantItems(overwritten.readings).get('')?.output);
  });
  expect(readFieldNodeRevision(root, refresh)).toBe(revision + 1);
});

it('does not request refresh for the lifetime of an appended item or its fields', () => {
  const schema: BlueprintSchema = {
    type: 'array',
    items: {
      type: 'object',
      properties: { name: { type: 'string', default: 'new' } },
    },
  };
  const { root } = createDispatchTree(schema);
  dispatchMount(root, [{ name: 'first' }]);
  dispatchPush(root, {});
  const item = root.children![1];
  const name = item.children![0];
  expect(name.__value__).toBe('new');
  expect(readFieldNodeRevision(item, refresh)).toBe(0);
  expect(readFieldNodeRevision(name, refresh)).toBe(0);
});

it('requests refresh when a moved field reads a changed dependency', () => {
  const schema: BlueprintSchema = {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        second: { type: 'string', controls: { derived: '../../1/name' } },
      },
    },
  };
  const { root } = createDispatchTree(schema);
  dispatchMount(root, [{ name: 'a' }, { name: 'b' }, { name: 'c' }]);
  const field = root.children![2].__childrenByName__!.second;
  const before = readFieldNodeRevision(field, refresh);
  expect(field.__value__).toBe('b');
  dispatchRemove(root, 1);
  expect(root.children![1].__childrenByName__!.second).toBe(field);
  expect(field.__value__).toBe('c');
  expect(readFieldNodeRevision(field, refresh)).toBe(before + 1);
});
