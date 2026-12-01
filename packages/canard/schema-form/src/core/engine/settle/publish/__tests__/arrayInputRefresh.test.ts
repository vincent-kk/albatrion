import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../blueprint';
import { FieldNodeEventType } from '../../../record';
import {
  dispatchMount,
  dispatchPush,
  dispatchRemove,
  readFieldNodeRevision,
} from '../../../write';

/** The refresh revision counts requests even when no input has subscribed yet. */
const refresh = FieldNodeEventType.RequestRefresh;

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
