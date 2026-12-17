import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { createDispatchTree } from '../../../../../__tests__/fixtures/createDispatchTree';
import { FieldNodeEventType } from '../../../../../structures/record';
import { WriteOption } from '../../../../../foundations/types/value';
import {
  dispatchBatch,
  dispatchMount,
  dispatchRelayInput,
  dispatchSetValue,
  subscribeFieldNode,
} from '../../../../dispatch';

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

it('uses a same-value write before the first relay as a touch', () => {
  const { root, amount, received } = mountCountedField();
  dispatchBatch(root, () => {
    dispatchSetValue(amount, 0);
    dispatchRelayInput(amount, 1, WriteOption.Overwrite, () => undefined);
  });
  expect(amount.__value__).toBe(0);
  expect(received).toEqual({ refresh: 1, value: 0 });
});

it('does not deliver a strategy refresh to a field that first entered inside the batch', () => {
  const root = nodeFromJSONSchema({
    defaultValue: { show: false, close: false, p: { x: 2 } },
    jsonSchema: {
      type: 'object',
      properties: { show: { type: 'boolean' }, close: { type: 'boolean' } },
      allOf: [
        {
          controls: { active: './show' },
          properties: {
            p: { type: 'object', properties: { x: { type: 'number' } } },
          },
        },
        {
          controls: { active: './show && ./close' },
          properties: { p: { type: 'object', options: { terminal: true } } },
        },
      ],
    },
  });
  expect(root.find('/p')).toBeNull();
  root.batch(() => {
    root.find('/show')!.setValue(true);
    const entered = root.find('/p')!;
    expect(entered.strategy).toBe('branch');
    root.find('/close')!.setValue(true);
    expect(entered.strategy).toBe('terminal');
    expect(root.find('/p')).toBe(entered);
  });
  expect(root.find('/p')!.revision(FieldNodeEventType.RequestRefresh)).toBe(0);
});
