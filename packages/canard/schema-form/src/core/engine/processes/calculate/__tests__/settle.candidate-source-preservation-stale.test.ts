import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchSetValue } from '../../dispatch';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { readInactiveValuesAt } from './fixtures/readInactiveValuesAt';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';

it('preserves reachable descendants when their object leaves', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: { a: { type: 'boolean' } },
    allOf: [
      {
        controls: { active: './a' },
        properties: {
          v: {
            type: 'object',
            properties: { x: { type: 'number' } },
          },
        },
      },
      { controls: { active: false }, properties: { v: { type: 'string' } } },
    ],
  });
  dispatchMount(root, { a: true, v: { x: 37 } });
  dispatchSetValue(getDispatchNode(root, 'a'), false);
  expect(root.__outputValue__).toEqual({ a: false });
  expect(readRetainedSlotSource(root, '/v/x', 'number')).toBe(37);
  expect(readInactiveValuesAt(root, '')).toEqual([
    { path: '/v', value: { x: 37 } },
  ]);
  dispatchSetValue(getDispatchNode(root, 'a'), true);
  expect(root.__outputValue__).toEqual({ a: true, v: { x: 37 } });
});
