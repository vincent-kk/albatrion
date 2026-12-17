import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { dispatchMount, dispatchPush, dispatchSetValue } from '../../dispatch';
import { getDispatchNode } from './fixtures/getDispatchNode';
import {
  readRetainedSlotSource,
} from './fixtures/readRetainedSlotSource';

afterEach(() => vi.restoreAllMocks());

describe('candidate exit policy ownership', () => {
  it('admitting a string discards the inactive object before either departure policy can run', () => {
    const { root } = createDispatchTree(
      propertySchema(
        { type: 'object', properties: { x: { type: 'number' } } },
        { type: 'string', controls: { unsetOnInactive: true } },
      ),
    );
    dispatchMount(root, { a: true, b: false, v: { x: 5 } });
    dispatchSetValue(getDispatchNode(root, 'a'), false);
    dispatchSetValue(getDispatchNode(root, 'b'), true);
    dispatchSetValue(getDispatchNode(root, 'b'), false);
    expect(readRetainedSlotSource(root, '/v/x', 'number')).toBeUndefined();
    dispatchSetValue(getDispatchNode(root, 'a'), true);
    expect(getDispatchNode(root, 'v').__value__).toEqual({});
  });

  it('array departure preserves descendants already inactive under its own lifetime', () => {
    const { root } = createDispatchTree(
      propertySchema(
        { type: 'object', properties: { x: { type: 'number' } } },
        {
          type: 'array',
          controls: { unsetOnInactive: true },
          items: {
            type: 'object',
            properties: {
              show: { type: 'boolean' },
              drop: { type: 'number', controls: { active: '../show' } },
              keep: {
                type: 'number',
                controls: { active: '../show', unsetOnInactive: false },
              },
            },
          },
        },
      ),
    );
    dispatchMount(root, { a: true, b: false, v: { x: 5 } });
    dispatchSetValue(getDispatchNode(root, 'a'), false);
    dispatchSetValue(getDispatchNode(root, 'b'), true);
    const array = getDispatchNode(root, 'v');
    dispatchPush(array, { show: true, drop: 11, keep: 12 });
    dispatchSetValue(getDispatchNode(array, '0', 'show'), false);
    expect(readRetainedSlotSource(root, '/v/0/drop', 'number')).toBe(11);
    expect(readRetainedSlotSource(root, '/v/0/keep', 'number')).toBe(12);
    dispatchSetValue(getDispatchNode(root, 'b'), false);
    expect(readRetainedSlotSource(root, '/v/x', 'number')).toBeUndefined();
    expect(readRetainedSlotSource(root, '/v/0/drop', 'number')).toBe(11);
    expect(readRetainedSlotSource(root, '/v/0/keep', 'number')).toBe(12);
  });

  it.each([false, true])(
    'discarded object numeric key stays empty after array departure, clear=%s',
    (clear) => {
      const { root } = createDispatchTree(
        propertySchema(
          { type: 'object', properties: { '0': { type: 'number' } } },
          {
            type: 'array',
            items: { type: 'number' },
            controls: { unsetOnInactive: clear },
          },
        ),
      );
      dispatchMount(root, { a: true, b: false, v: { '0': 5 } });
      dispatchSetValue(getDispatchNode(root, 'a'), false);
      dispatchSetValue(getDispatchNode(root, 'b'), true);
      dispatchSetValue(getDispatchNode(root, 'b'), false);
      expect(readRetainedSlotSource(root, '/v/0', 'number')).toBeUndefined();
      dispatchSetValue(getDispatchNode(root, 'a'), true);
      expect(getDispatchNode(root, 'v', '0').source).toBeUndefined();
      expect(getDispatchNode(root, 'v').__value__).toEqual({});
    },
  );
});

/**
 * Bind two independently gated candidates to one property.
 * @param a - Earlier candidate and its child contract
 * @param b - Later candidate and its exit policy
 * @returns Root schema with independent candidate switches
 */
const propertySchema = (
  a: BlueprintSchema,
  b: BlueprintSchema,
): BlueprintSchema => ({
  type: 'object',
  properties: { a: { type: 'boolean' }, b: { type: 'boolean' } },
  allOf: [
    { controls: { active: './a' }, properties: { v: a } },
    { controls: { active: './b' }, properties: { v: b } },
  ],
});
