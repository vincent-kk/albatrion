import { describe, expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '../../../foundations/types/value';
import {
  dispatchMount,
  dispatchResetForm,
  dispatchResetSubtree,
  dispatchSetValue,
} from '../../dispatch';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';

describe('inactive sources follow write and reset scope', () => {
  it.each([
    'whole-write',
    'merge',
    'load',
    'subtree-reset',
    'form-reset',
  ] as const)(
    '%s preserves an inactive child until a reset covers it',
    (operation) => {
      const { root } = createDispatchTree({
        type: 'object',
        properties: {
          a: { type: 'boolean' },
          b: { type: 'boolean' },
          box: {
            type: 'object',
            allOf: [
              {
                controls: { active: '../a' },
                properties: {
                  v: { type: 'object', properties: { x: { type: 'number' } } },
                },
              },
              {
                controls: { active: '../b' },
                properties: { v: { type: 'array', items: { type: 'number' } } },
              },
            ],
          },
          outside: {
            type: 'object',
            properties: {
              show: { type: 'boolean' },
              hidden: { type: 'number', controls: { active: '../show' } },
            },
          },
        },
      });
      dispatchMount(root, {
        a: true,
        b: false,
        box: { v: { x: 1 } },
        outside: { show: true, hidden: 7 },
      });
      dispatchSetValue(getDispatchNode(root, 'box', 'v', 'x'), 5);
      dispatchSetValue(getDispatchNode(root, 'a'), false);
      dispatchSetValue(getDispatchNode(root, 'outside', 'show'), false);
      expect(readRetainedSlotSource(root, '/box/v/x', 'number')).toBe(5);
      expect(readRetainedSlotSource(root, '/outside/hidden', 'number')).toBe(7);
      const box = getDispatchNode(root, 'box');
      switch (operation) {
        case 'whole-write':
          dispatchSetValue(box, {});
          break;
        case 'merge':
          dispatchSetValue(box, { v: undefined }, WriteOption.Merge);
          break;
        case 'load':
          writeFieldNode(
            box,
            {},
            FieldNodeWriteKind.Load,
            WriteOption.Overwrite,
          );
          break;
        case 'subtree-reset':
          dispatchResetSubtree(box);
          break;
        case 'form-reset':
          dispatchResetForm(root, {
            a: false,
            b: false,
            box: {},
            outside: { show: false },
          });
          break;
      }
      // A reset leaves no kept source below an unselected child it loads.
      const retained =
        operation === 'subtree-reset' || operation === 'form-reset'
          ? undefined
          : 5;
      if (operation === 'subtree-reset')
        expect(box.__outputValue__).toEqual({ v: { x: 1 } });
      expect(readRetainedSlotSource(root, '/box/v/x', 'number')).toBe(retained);
      expect(readRetainedSlotSource(root, '/outside/hidden', 'number')).toBe(
        operation === 'form-reset' ? undefined : 7,
      );
      dispatchSetValue(getDispatchNode(root, 'a'), true);
      expect(getDispatchNode(root, 'box', 'v').__value__).toEqual(
        retained === undefined ? undefined : { x: retained },
      );
      dispatchSetValue(getDispatchNode(root, 'outside', 'show'), true);
      expect(getDispatchNode(root, 'outside', 'hidden').source).toBe(
        operation === 'form-reset' ? undefined : 7,
      );
    },
  );
});
