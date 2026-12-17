import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { step } from '../../../__tests__/step-reference/step';
import {
  dispatchInsert,
  dispatchMount,
  dispatchPush,
  dispatchRemove,
  dispatchSetValue,
  dispatchUpdate,
} from '../../dispatch';

it.each([false, true])(
  'reads the parent projection at an empty string position (trim=%s)',
  (omitTrailingEmpty) => {
    const schema = {
      type: 'object',
      properties: {
        arr: {
          type: 'array',
          items: { type: 'string' },
          options: { omitTrailingEmpty },
        },
      },
    } as const;
    const { root } = createDispatchTree(schema);
    const value = { arr: [''] };
    dispatchMount(root, value);
    const loaded = step(schema, undefined, { kind: 'load', value });
    const list = root.__childrenByName__!.arr;
    const item = list.children![0];
    expect(root.__outputValue__).toEqual(loaded.readings.get('')?.output);
    expect
      .soft(item.__outputValue__)
      .toBe(loaded.readings.get('/arr/0')?.output);

    expect(dispatchRemove(list, 3)).toBeUndefined();
    const removed = step(schema, loaded.state, {
      kind: 'remove',
      path: '/arr',
      index: 3,
    });
    expect(root.__outputValue__).toEqual(removed.readings.get('')?.output);
    expect(item.__outputValue__).toBe(removed.readings.get('/arr/0')?.output);
    expect(dispatchPush(list, 'next')).toBe(2);
    const pushed = step(schema, removed.state, {
      kind: 'push',
      path: '/arr',
      value: 'next',
    });
    expect(root.__outputValue__).toEqual(pushed.readings.get('')?.output);
    expect(item.__outputValue__).toBe(pushed.readings.get('/arr/0')?.output);
  },
);

it('array entry moves held lifetimes with their sources and memory', () => {
  const schema = {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        value: { type: 'number' },
        derived: { type: 'number', controls: { derived: '../value * 2' } },
      },
    },
  } as const;
  const initial = [{ value: 1 }, { value: 2 }];
  const reference = step(schema, undefined, { kind: 'load', value: initial });
  const { root } = createDispatchTree(schema);
  dispatchMount(root, initial);
  const removed = root.__childrenByName__?.['0'];
  const held = root.__childrenByName__?.['1'];
  if (!held || !removed) throw Error('Expected two live item records');
  const inserted = step(schema, reference.state, {
    kind: 'insert',
    path: '',
    index: 0,
    value: { value: 3 },
  });
  expect(dispatchInsert(root, 0, { value: 3 })).toBe(3);
  expect(root.__childrenByName__?.['2']).toBe(held);
  expect(held.path).toBe('/2');
  expect(root.__outputValue__).toEqual(inserted.readings.get('')?.output);

  const shortened = step(schema, inserted.state, {
    kind: 'remove',
    path: '',
    index: 1,
  });
  expect(dispatchRemove(root, 1)).toEqual({ value: 1, derived: 2 });
  expect(root.__childrenByName__?.['1']).toBe(held);
  expect(held.path).toBe('/1');
  expect(removed.isDetached).toBe(true);
  expect(root.__outputValue__).toEqual(shortened.readings.get('')?.output);

  const value = held.__childrenByName__?.value;
  if (!value) throw Error('Expected the moved item to own value');
  dispatchSetValue(value, 9);
  const written = step(schema, shortened.state, {
    path: '/1/value',
    value: 9,
  });
  expect(root.__outputValue__).toEqual(written.readings.get('')?.output);
});

it('shifts a fixed tuple prefix through its declared tail', () => {
  const schema = {
    type: 'array',
    prefixItems: [
      { type: 'string', title: 'first' },
      { type: 'string', title: 'second' },
    ],
    items: { type: 'string', title: 'tail' },
  } as const;
  const { root } = createDispatchTree(schema);
  dispatchMount(root, ['first', 'second', 'tail']);
  const first = root.__childrenByName__?.['0'];
  const second = root.__childrenByName__?.['1'];
  const tail = root.__childrenByName__?.['2'];
  if (!first || !second || !tail) throw Error('Expected all tuple records');

  expect(dispatchInsert(root, 0, 'new')).toBe(4);
  expect(root.__outputValue__).toEqual(['new', 'first', 'second', 'tail']);
  expect(root.__childrenByName__?.['3']).toBe(tail);
  expect(first.isDetached).toBe(true);
  expect(second.isDetached).toBe(true);

  expect(dispatchRemove(root, 0)).toBe('new');
  expect(root.__outputValue__).toEqual(['first', 'second', 'tail']);
  expect(root.__childrenByName__?.['2']).toBe(tail);
});

it('updates a raw tuple extra without rewriting declared positions', () => {
  const schema = {
    type: 'array',
    prefixItems: [{ type: 'number' }],
    items: false,
  } as const;
  const { root } = createDispatchTree(schema);
  dispatchMount(root, ['4', 'before']);
  const held = root.__childrenByName__?.['0'];
  if (!held) throw Error('Expected the declared tuple position');
  expect(held.source).toBe('4');
  expect(held.__value__).toBe(4);
  expect(dispatchUpdate(root, 1, 'after')).toBe('after');
  expect(root.__childrenByName__?.['0']).toBe(held);
  expect(held.source).toBe('4');
  expect(root.source).toEqual(['4', 'after']);
  expect(root.__outputValue__).toEqual([4, 'after']);
});
