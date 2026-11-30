import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../blueprint';
import {
  dispatchInsert,
  dispatchMount,
  dispatchSetValue,
} from '../../../write';
import { getDispatchNode } from '../../__tests__/fixtures/getDispatchNode';
import { readFieldNodeInactiveValues } from '../../utils/detached/readFieldNodeInactiveValues';

it.each([[false], [true]] as const)(
  'retains children already inactive before their array exits, candidate=%s',
  (candidate) => {
    const item: BlueprintSchema = {
      type: 'object',
      controls: { active: '../../show' },
      properties: {
        keep: { type: 'string', controls: { unsetOnInactive: false } },
        drop: { type: 'string' },
      },
      ...(candidate
        ? {
            allOf: [
              {
                controls: { active: false },
                properties: { choice: { type: 'number' } },
              },
              {
                controls: { active: false },
                properties: { choice: { type: 'string' } },
              },
            ],
          }
        : {}),
    };
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        show: { type: 'boolean' },
        list: {
          type: 'array',
          controls: { active: '../open', unsetOnInactive: true },
          prefixItems: [item, item, item],
        },
      },
    });

    dispatchMount(root, {
      open: true,
      show: true,
      list: [{ keep: 'held', drop: 'gone' }],
    });
    const list = getDispatchNode(root, 'list');
    dispatchSetValue(getDispatchNode(root, 'show'), false);
    dispatchInsert(list, 0, {});
    dispatchSetValue(getDispatchNode(root, 'open'), false);
    expect(readFieldNodeInactiveValues(root)).toEqual([
      { path: '/list', value: [{}, { keep: 'held', drop: 'gone' }] },
    ]);
    dispatchSetValue(getDispatchNode(root, 'open'), true);
    expect(getDispatchNode(root, 'list').__itemCount__).toBe(2);
    expect(readFieldNodeInactiveValues(root)).toEqual([
      { path: '/list/1/keep', value: 'held' },
      { path: '/list/1/drop', value: 'gone' },
    ]);
    dispatchSetValue(getDispatchNode(root, 'show'), true);
    expect(getDispatchNode(root, 'list').__value__).toEqual([
      {},
      { keep: 'held', drop: 'gone' },
    ]);
  },
);
