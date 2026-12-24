import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import {
  dispatchInsert,
  dispatchMount,
  dispatchRemove,
  dispatchSetValue,
} from '../../dispatch';
import { readFieldNodeDefaultValue } from '../processes/reflect';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';

it.each(['insert', 'remove'] as const)(
  'W1 %s moves a descendant and its source beneath an array with one immediate item template',
  (operation) => {
    const normal = nestedArray(false);
    const reversed = nestedArray(true);
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        kind: { type: 'string' },
        list: {
          type: 'array',
          prefixItems:
            operation === 'insert'
              ? [normal, reversed, reversed]
              : [reversed, normal, reversed],
        },
      },
    });
    const initial = {
      kind: 'string',
      list: operation === 'insert' ? [[{ v: 'live' }]] : [[], [{ v: 'live' }]],
    };
    dispatchMount(root, initial);
    const source = operation === 'insert' ? 0 : 1;
    const destination = operation === 'insert' ? 1 : 0;
    const sourcePath = `/list/${source}/0/v`;
    const path = `/list/${destination}/0/v`;
    const list = getDispatchNode(root, 'list');
    const old = getDispatchNode(list, '' + source);
    dispatchSetValue(getDispatchNode(root, 'kind'), 'number');
    dispatchSetValue(getDispatchNode(old, '0', 'v'), 37);
    expect(getDispatchNode(old, '0', 'v').source).toBe(37);
    dispatchSetValue(getDispatchNode(root, 'kind'), 'string');

    expect(readRetainedSlotSource(root, sourcePath, 'number')).toBeUndefined();

    if (operation === 'insert') dispatchInsert(list, 0, []);
    else dispatchRemove(list, 0);
    expect(old.isDetached).toBe(true);
    expect(getDispatchNode(list, '' + destination, '0', 'v').source).toBe(37);

    expect(list.__value__).toEqual(
      operation === 'insert' ? [[], [{ v: 37 }]] : [[{ v: 37 }]],
    );
    expect(root.__outputValue__).toEqual(root.__value__);
    expect(readRetainedSlotSource(root, path, 'string')).toBeUndefined();

    dispatchSetValue(getDispatchNode(root, 'kind'), 'number');
    expect(getDispatchNode(list, '' + destination, '0', 'v').source).toBe(37);
    expect(getDispatchNode(list, '' + destination, '0', 'v').__value__).toBe(
      '37',
    );
    expect(readRetainedSlotSource(root, path, 'number')).toBeUndefined();

    dispatchSetValue(getDispatchNode(root, 'kind'), 'string');
    expect(getDispatchNode(list, '' + destination, '0', 'v').source).toBe(37);
    expect(readRetainedSlotSource(root, path, 'string')).toBeUndefined();
    expect(
      readFieldNodeDefaultValue(getDispatchNode(list, String(destination))),
    ).toEqual([{ v: 'live' }]);
    if (operation === 'insert')
      expect(readFieldNodeDefaultValue(getDispatchNode(list, '0'))).toEqual([]);
  },
);

/** Build an intermediate array whose only object item contains both candidate kinds. */
function nestedArray(reversed: boolean): BlueprintSchema {
  return {
    type: 'array',
    items: {
      type: 'object',
      allOf: [
        {
          controls: {
            active: `../../../kind === "${reversed ? 'number' : 'string'}"`,
          },
          properties: { v: { type: 'string' } },
        },
        {
          controls: {
            active: `../../../kind === "${reversed ? 'string' : 'number'}"`,
          },
          properties: { v: { type: 'number' } },
        },
      ],
    },
  };
}
