import { readRetiredObservation } from '@/schema-form/core/__tests__/fixtures/readRetiredObservation';

import { expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchSetValue } from '../../dispatch';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { readInactiveValuesAt } from './fixtures/readInactiveValuesAt';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';

it.each([
  { slots: 1, filters: 15 },
  { slots: 32, filters: 77 },
])(
  'keeps filter cost and retained sources for $slots suppressed single-kind exits with unrelated candidates',
  ({ slots, filters }) => {
    const { root, runtime } = createDispatchTree({
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        list: {
          type: 'array',
          items: { type: 'string', controls: { active: '../../open' } },
        },
      },
      allOf: [
        {
          controls: { active: false },
          properties: { other: { type: 'number' } },
        },
        {
          controls: { active: false },
          properties: { other: { type: 'string' } },
        },
      ],
    });
    const values = new Array<string>(slots).fill('kept');
    dispatchMount(root, { open: true, list: values });
    const list = getDispatchNode(root, 'list');
    expect(readRetiredObservation(root.blueprintNode, 'hasCandidateDescendants')).toBe(true);
    expect(readRetiredObservation(list.blueprintNode, 'hasCandidateDescendants') === true).toBe(false);
    const open = getDispatchNode(root, 'open');
    runtime.disableAutomaticWrites = true;
    const filter = vi.spyOn(Array.prototype, 'filter');
    let filterCalls = 0;
    try {
      dispatchSetValue(open, false);
      filterCalls = filter.mock.calls.length;
    } finally {
      filter.mockRestore();
    }
    expect(filterCalls).toBeLessThanOrEqual(filters);
    expect(root.__outputValue__).toEqual({
      open: false,
      list: new Array(slots).fill(null),
    });
    expect(root.__value__).toEqual(root.__outputValue__);
    const inactive = [];
    for (let index = 0; index < slots; index++) {
      const path = '/list/' + index;
      expect(readRetainedSlotSource(root, path, 'string')).toBe('kept');
      inactive.push({ path, value: 'kept' });
    }
    expect(readInactiveValuesAt(root, '')).toEqual(inactive);
    dispatchSetValue(open, true);
    expect(root.__outputValue__).toEqual({ open: true, list: values });
  },
);

it.each([{ slots: 1 }, { slots: 32 }])(
  'preserves retained candidate sources for $slots suppressed candidate-slot exits',
  ({ slots }) => {
    const { root, runtime } = createDispatchTree({
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        list: {
          type: 'array',
          allOf: [
            { controls: { active: '../open' }, items: { type: 'string' } },
            { controls: { active: false }, items: { type: 'number' } },
          ],
        },
      },
    });
    const values = new Array<string>(slots).fill('kept');
    dispatchMount(root, { open: true, list: values });
    const list = getDispatchNode(root, 'list');
    expect(readRetiredObservation(list.blueprintNode, 'hasCandidateDescendants')).toBe(true);
    const open = getDispatchNode(root, 'open');
    runtime.disableAutomaticWrites = true;
    dispatchSetValue(open, false);
    expect(root.__outputValue__).toEqual({
      open: false,
      list: new Array(slots).fill(null),
    });
    expect(root.__value__).toEqual(root.__outputValue__);
    for (let index = 0; index < slots; index++)
      expect(readRetainedSlotSource(root, '/list/' + index, 'string')).toBe(
        'kept',
      );
    dispatchSetValue(open, true);
    expect(root.__outputValue__).toEqual({ open: true, list: values });
  },
);
