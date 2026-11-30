import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { FieldNodeEventType } from '../../../record';
import {
  dispatchBatch,
  dispatchMount,
  dispatchSetValue,
  subscribeFieldNode,
} from '../../../write';

/**
 * Mount one number field and count the refresh requests and value events it receives.
 * @returns The mounted root, the field and its received event counts
 */
const mountCountedField = () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: { amount: { type: 'number' } },
  });
  dispatchMount(root, { amount: 0 });
  const amount = root.__childrenByName__?.amount;
  if (!amount) throw Error('Expected a live amount field');
  const received = { refresh: 0, value: 0 };
  subscribeFieldNode(amount, ({ type }) => {
    if (type & FieldNodeEventType.RequestRefresh) received.refresh++;
    if (type & FieldNodeEventType.UpdateValue) received.value++;
  });
  return { root, amount, received };
};

it('requests no refresh for a path a batch restores to its first reading', () => {
  const { root, amount, received } = mountCountedField();
  dispatchBatch(root, () => {
    dispatchSetValue(amount, 1);
    dispatchSetValue(amount, 0);
  });
  expect(amount.__value__).toBe(0);
  expect(received).toEqual({ refresh: 0, value: 0 });
});

it('requests a refresh when the endpoint readings of a path differ', () => {
  const { root, amount, received } = mountCountedField();
  dispatchBatch(root, () => {
    dispatchSetValue(amount, 1);
    dispatchSetValue(amount, 2);
  });
  expect(received).toEqual({ refresh: 1, value: 1 });
  dispatchSetValue(amount, 3);
  expect(received).toEqual({ refresh: 2, value: 2 });
});
