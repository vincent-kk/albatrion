import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchSetValue } from '../../dispatch';
import { readFieldNodeInactiveValues } from '../processes/reflect';
import { getDispatchNode } from './fixtures/getDispatchNode';

it.each([
  ['on', true],
  ['off', true],
  ['verify', true],
  ['on', false],
  ['off', false],
  ['verify', false],
] as const)(
  '%s retains the array extent and discards the source of replaced items, absent=%s',
  (_mode, absent) => {
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        a: { type: 'boolean' },
        b: { type: 'boolean' },
        list: {
          type: 'array',
          controls: { active: '../open' },
          allOf: [
            { controls: { active: '../a' }, items: { type: 'string' } },
            { controls: { active: '../b' }, items: { type: 'number' } },
          ],
        },
      },
    });
    dispatchMount(root, { open: true, a: true, b: false, list: ['A'] });
    if (absent) dispatchSetValue(getDispatchNode(root, 'a'), false);
    dispatchSetValue(getDispatchNode(root, 'open'), false);
    const first = readFieldNodeInactiveValues(root);
    expect(first).toEqual([
      { path: '/list', value: ['A'] },
    ]);
    if (!absent) dispatchSetValue(getDispatchNode(root, 'a'), false);
    dispatchSetValue(getDispatchNode(root, 'b'), true);
    dispatchSetValue(getDispatchNode(root, 'open'), true);
    expect(getDispatchNode(root, 'list').__value__).toEqual([undefined]);
    dispatchSetValue(getDispatchNode(root, 'open'), false);
    const second = readFieldNodeInactiveValues(root);
    expect(second).toEqual([
      { path: '/list', value: [undefined] },
    ]);
    expect(second[0]).not.toBe(first[0]);
    dispatchSetValue(getDispatchNode(root, 'b'), false);
    dispatchSetValue(getDispatchNode(root, 'a'), true);
    dispatchSetValue(getDispatchNode(root, 'open'), true);
    expect(getDispatchNode(root, 'list').__value__).toEqual([undefined]);
  },
);
