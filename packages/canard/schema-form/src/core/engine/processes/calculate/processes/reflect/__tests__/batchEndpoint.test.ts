import { expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../../../__tests__/fixtures/createDispatchTree';
import { FieldNodeEventType } from '../../../../../structures/record';
import {
  dispatchBatch,
  dispatchMount,
  dispatchSetValue,
  subscribeFieldNode,
} from '../../../../dispatch';

it('delivers the two published endpoints of the outer batch while keeping intermediate reactions', () => {
  const schema = {
    type: 'object',
    properties: {
      trigger: {
        type: 'number',
        controls: {
          inject: (value: unknown) => ({
            '/receipt': value === 1 ? 7 : undefined,
          }),
        },
      },
      receipt: { type: 'number' },
    },
  } as const;
  const initial = { trigger: 0, receipt: 0 };
  const { root, runtime } = createDispatchTree(schema);
  dispatchMount(root, initial);
  const { trigger, receipt } = root.__childrenByName__ ?? {};
  if (!trigger || !receipt) throw Error('Expected both live fields');
  const triggerValue = vi.fn();
  const receiptValue = vi.fn();
  const onChange = (runtime.onChange = vi.fn());
  subscribeFieldNode(trigger, ({ type }) => {
    if (type & FieldNodeEventType.UpdateValue) triggerValue();
  });
  subscribeFieldNode(receipt, ({ type, payload }) => {
    if (type & FieldNodeEventType.UpdateValue)
      receiptValue(payload?.[FieldNodeEventType.UpdateValue]);
  });
  dispatchBatch(root, () => {
    dispatchSetValue(trigger, 1);
    expect(receipt.__value__).toBe(7);
    dispatchBatch(root, () => dispatchSetValue(trigger, 0));
    expect(receiptValue).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });
  expect(triggerValue).not.toHaveBeenCalled();
  expect(receiptValue).toHaveBeenCalledExactlyOnceWith({
    previous: 0,
    current: undefined,
  });
  expect(onChange).toHaveBeenCalledExactlyOnceWith({ trigger: 0 });
});
