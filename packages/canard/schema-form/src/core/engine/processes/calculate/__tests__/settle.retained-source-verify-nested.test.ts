import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchRemove, dispatchSetValue } from '../../dispatch';
import { getDispatchNode } from './fixtures/getDispatchNode';

it('discards a kept nested source when another type enters after its host reopens', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      kind: { type: 'string' },
      group: {
        type: 'object',
        controls: { active: '../open' },
        oneOf: [
          {
            controls: { active: '../kind === "string"' },
            properties: { value: { type: 'string' } },
          },
          {
            controls: { active: '../kind === "number"' },
            properties: { value: { type: 'number', default: 37 } },
          },
        ],
      },
    },
  });
  dispatchMount(root, {
    open: true,
    kind: 'string',
    group: { value: 'saved' },
  });
  dispatchSetValue(getDispatchNode(root, 'open'), false);
  dispatchSetValue(getDispatchNode(root, 'kind'), 'number');
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  const numeric = getDispatchNode(root, 'group', 'value');
  expect(numeric.__schema__.schema).toMatchObject({ type: 'number' });
  expect(numeric.__value__).toBe(37);
  dispatchSetValue(getDispatchNode(root, 'kind'), 'string');
  const text = getDispatchNode(root, 'group', 'value');
  expect(text.__schema__.schema).toMatchObject({ type: 'string' });
  expect(text.__value__).toBeUndefined();
});

it('compares inactive descendants after a gate changes while their host is absent', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      allow: { type: 'boolean' },
      group: {
        type: 'object',
        controls: { active: '../open' },
        properties: {
          value: { type: 'string', controls: { active: '#/allow' } },
        },
      },
    },
  });
  dispatchMount(root, { open: true, allow: true, group: { value: 'saved' } });
  dispatchSetValue(getDispatchNode(root, 'open'), false);
  dispatchSetValue(getDispatchNode(root, 'allow'), false);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(getDispatchNode(root, 'group').__value__).toEqual({});
  dispatchSetValue(getDispatchNode(root, 'allow'), true);
  expect(getDispatchNode(root, 'group', 'value').__value__).toBe('saved');
});

it('compares cloned array subtrees and a following structural move', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      group: {
        type: 'object',
        controls: { active: '../open' },
        properties: {
          list: {
            type: 'array',
            items: {
              type: 'object',
              properties: { text: { type: 'string' } },
            },
          },
        },
      },
    },
  });
  dispatchMount(root, {
    open: true,
    group: { list: [{ text: 'first' }, { text: 'second' }] },
  });
  const old = getDispatchNode(root, 'group', 'list', '0');
  dispatchSetValue(getDispatchNode(root, 'open'), false);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(getDispatchNode(root, 'group', 'list', '0')).not.toBe(old);
  dispatchRemove(getDispatchNode(root, 'group', 'list'), 0);
  expect(getDispatchNode(root, 'group', 'list', '0', 'text').__value__).toBe(
    'second',
  );
});
