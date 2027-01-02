import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import {
  dispatchInsert,
  dispatchMount,
  dispatchRemove,
  dispatchSetValue,
} from '../../dispatch';
import { readFieldNodeInactiveValues } from '../processes/reflect';
import { getDispatchNode } from './fixtures/getDispatchNode';

it.each([
  ['insert', 'string', '37', 37, 37],
  ['remove', 'string', '37', 37, 37],
  ['insert', 'number', 37, '37', '37'],
  ['remove', 'number', 37, '37', '37'],
] as const)(
  'moves depth-zero %s root candidates from %s',
  (operation, live, shownValue, movedValue, readmittedValue) => {
    const current: BlueprintSchema = {
      type: live,
      default: live === 'string' ? 'held' : 37,
    };
    const other: BlueprintSchema = {
      type: live === 'string' ? 'number' : 'string',
    };
    const positions =
      operation === 'insert' ? [current, other] : [other, current];
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        a: { type: 'boolean' },
        b: { type: 'boolean' },
        list: {
          type: 'array',
          allOf: [
            { controls: { active: '../a' }, prefixItems: positions },
            {
              controls: { active: '../b' },
              prefixItems: operation === 'insert' ? [other] : [other, other],
            },
          ],
        },
      },
    });

    const stored = live === 'string' ? 37 : 'held';
    const liveValue = live === 'string' ? 'held' : 37;
    dispatchMount(root, {
      a: false,
      b: true,
      list: operation === 'insert' ? [stored] : [stored, stored],
    });
    const list = getDispatchNode(root, 'list');
    dispatchSetValue(getDispatchNode(root, 'b'), false);
    dispatchSetValue(getDispatchNode(root, 'a'), true);
    const sourceIndex = operation === 'insert' ? 0 : 1;
    const original = getDispatchNode(list, '' + sourceIndex);
    expect(original.__value__).toBe(shownValue);
    if (operation === 'insert') dispatchInsert(list, 0, liveValue);
    else dispatchRemove(list, 0);
    const destination = operation === 'insert' ? 1 : 0;
    const moved = getDispatchNode(list, '' + destination);
    expect(moved.__value__).toBe(movedValue);
    expect(moved.source).toBe(37);
    expect(original.isDetached).toBe(true);
    if (operation === 'insert') dispatchRemove(list, 0);
    else dispatchInsert(list, 0, stored);
    expect(getDispatchNode(list, '' + sourceIndex).__value__).toBe(shownValue);
    dispatchSetValue(getDispatchNode(root, 'a'), false);
    dispatchSetValue(getDispatchNode(root, 'b'), true);
    expect(getDispatchNode(list, '' + sourceIndex).__value__).toBe(
      readmittedValue,
    );
    expect(readFieldNodeInactiveValues(root)).toEqual([]);
  },
);
