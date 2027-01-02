import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { OutsideReferenceError } from '../../../__tests__/step-reference/OutsideReferenceError';
import { step } from '../../../__tests__/step-reference/step';
import { dispatchMount, dispatchPush, dispatchSetValue } from '../../dispatch';

it('pushes a terminal array union even while it holds a scalar', () => {
  const schema = {
    type: ['array', 'string'],
    options: { terminal: true },
  } as const;
  const { root } = createDispatchTree(schema);
  const value = 'before';
  dispatchMount(root, value);
  const loaded = step(schema, undefined, { kind: 'load', value });
  expect(root.__outputValue__).toEqual(loaded.readings.get('')?.output);
  const pushed = step(schema, loaded.state, {
    kind: 'push',
    path: '',
    value: 5,
  });
  expect(dispatchPush(root, 5)).toBe(1);
  expect(root.__outputValue__).toEqual(pushed.readings.get('')?.output);
});

it('declines terminal array verbs when both container kinds are selected', () => {
  const schema = {
    type: ['array', 'object'],
    options: { terminal: true },
  } as const;
  const { root } = createDispatchTree(schema);
  const value = [1];
  dispatchMount(root, value);
  const loaded = step(schema, undefined, { kind: 'load', value });
  expect(root.__outputValue__).toEqual(loaded.readings.get('')?.output);
  expect(() =>
    step(schema, loaded.state, { kind: 'push', path: '', value: 5 }),
  ).toThrow(OutsideReferenceError);
  expect(() => dispatchPush(root, 5)).toThrow('Cannot push non-array node');
  expect(root.__outputValue__).toEqual(loaded.readings.get('')?.output);
});

it('declines a push when a gate selects the scalar type of a terminal union', () => {
  const schema = {
    type: 'object',
    properties: {
      scalar: { type: 'boolean' },
      items: { type: ['array', 'string'], options: { terminal: true } },
    },
    allOf: [
      {
        controls: { active: './scalar' },
        properties: { items: { type: 'string' } },
      },
    ],
  } as const;
  const { root } = createDispatchTree(schema);
  const value = { scalar: false, items: [1] };
  dispatchMount(root, value);
  const loaded = step(schema, undefined, { kind: 'load', value });
  expect(root.__outputValue__).toEqual(loaded.readings.get('')?.output);

  dispatchSetValue(root.__childrenByName__!.scalar, true);
  const narrowed = step(schema, loaded.state, { path: '/scalar', value: true });
  expect(root.__outputValue__).toEqual(narrowed.readings.get('')?.output);
  const refusal = expect.objectContaining({
    code: FormErrorCode.ArrayMethodOnNonArray,
    message: 'Cannot push non-array node at /items',
    details: expect.objectContaining({ path: '/items', method: 'push' }),
  });
  expect(() =>
    step(schema, narrowed.state, { kind: 'push', path: '/items', value: 5 }),
  ).toThrow(refusal);
  expect(() => dispatchPush(root.__childrenByName__!.items, 5)).toThrow(
    refusal,
  );
  expect(root.__outputValue__).toEqual(narrowed.readings.get('')?.output);
});

it('admits a push on a plain array', () => {
  const schema = { type: 'array', items: { type: 'number' } } as const;
  const { root } = createDispatchTree(schema);
  const value = [1];
  dispatchMount(root, value);
  const loaded = step(schema, undefined, { kind: 'load', value });
  expect(root.__outputValue__).toEqual(loaded.readings.get('')?.output);
  const pushed = step(schema, loaded.state, {
    kind: 'push',
    path: '',
    value: 5,
  });
  expect(dispatchPush(root, 5)).toBe(2);
  expect(root.__outputValue__).toEqual(pushed.readings.get('')?.output);
});
