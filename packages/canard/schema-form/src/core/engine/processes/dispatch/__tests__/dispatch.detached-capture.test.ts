import { describe, expect, it, vi } from 'vitest';

import { createDispatchTree } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import { FormWarningCode } from '@/schema-form/errors';

import { WriteOption } from '../../../foundations/types/value';
import { dispatchClear } from '../utils/entry/dispatchClear';
import { dispatchMount } from '../utils/entry/dispatchMount';
import { dispatchRelayInput } from '../utils/entry/dispatchRelayInput';
import { dispatchResetSubtree } from '../utils/entry/dispatchResetSubtree';
import { dispatchWriteInput } from '../utils/entry/dispatchWriteInput';

describe('65C-03 detached nodes keep no delivery capture', () => {
  it('resetSubtree on a perished item records no change fact and no affected path', () => {
    const { root, runtime } = createDispatchTree({
      type: 'object',
      properties: {
        w: { type: 'string', controls: { watch: ['#/rows/0/v'] } },
        rows: {
          type: 'array',
          items: { type: 'object', properties: { v: { type: 'string' } } },
        },
      },
    });
    dispatchMount(root, { w: 'x', rows: [{ v: 'a' }] });
    const rows = root.children?.find((child) => child.name === 'rows');
    const item = rows?.children?.[0];
    if (!rows || !item) throw new Error('Mounted rows item is missing');
    dispatchClear(rows);
    expect(item.isDetached).toBe(true);
    dispatchResetSubtree(item);
    expect(item.__deliveryChanges__).toBe(0);
    expect(runtime.deliveryAffectedPaths?.size ?? 0).toBe(0);
  });
});

it.each(['direct', 'relayed'] as const)(
  'reports a detached %s input before evaluating its updater',
  (transport) => {
    const { root, runtime } = createDispatchTree({
      type: 'array',
      items: { type: 'number' },
    });
    const report = vi.fn();
    runtime.errorReporter = { hasConsumer: () => true, report };
    dispatchMount(root, [2]);
    const item = root.children?.[0];
    if (!item) throw new Error('Expected one mounted item');
    dispatchClear(root);
    expect(item.isDetached).toBe(true);
    const previous = root.__outputValue__;
    const updater = vi.fn(() => 19);
    const relay = vi.fn();
    report.mockClear();

    if (transport === 'direct') dispatchWriteInput(item, updater);
    else dispatchRelayInput(item, updater, WriteOption.Overwrite, relay);

    expect(root.__outputValue__).toBe(previous);
    expect(updater).not.toHaveBeenCalled();
    expect(relay).not.toHaveBeenCalled();
    expect(report).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        code: FormWarningCode.DetachedNodeWrite,
        path: '/0',
      }),
    );
  },
);
