import { expect, it, vi } from 'vitest';

import { type FormErrorReporter, FormWarningCode } from '@/schema-form/errors';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchSetValue } from '../../dispatch';

it('stores a function at a typed field, and reads it inside a payload or at an undeclared key', () => {
  const callback = () => 'kept';
  const typed = createDispatchTree({ type: 'string' }).root;
  const terminal = createDispatchTree({
    type: 'object',
    options: { terminal: true },
  }).root;
  const branch = createDispatchTree({
    type: 'object',
    properties: { text: { type: 'string' } },
  }).root;

  dispatchMount(typed, 'old');
  dispatchMount(terminal, undefined);
  dispatchMount(branch, { text: 'old' });
  dispatchSetValue(typed, () => callback);
  dispatchSetValue(terminal, { callback });
  dispatchSetValue(branch, { text: callback, extra: callback });

  expect(Reflect.get(typed, 'source')).toBe(callback);
  expect(typed.__value__).toBeUndefined();
  expect(typed.__outputValue__).toBeUndefined();
  expect(Reflect.get(typed, 'isMisfit')).toBe(true);
  expect(terminal.__outputValue__).toEqual({ callback });
  expect(branch.__outputValue__).toEqual({ extra: callback });
  const text = branch.__childrenByName__?.text;
  if (!text) throw new Error('Expected the declared field');
  expect(Reflect.get(text, 'source')).toBe(callback);
  expect(Reflect.get(text, 'isMisfit')).toBe(true);
});

it('warns only when a terminal object source changes in the current operation', () => {
  const report = vi.fn<FormErrorReporter['report']>();
  const { root } = createDispatchTree(
    {
      type: 'object',
      properties: {
        payload: { type: 'object', options: { terminal: true } },
        sibling: { type: 'string' },
      },
    },
    undefined,
    undefined,
    { hasConsumer: () => true, report },
  );
  dispatchMount(root, {});
  const payload = root.__childrenByName__?.payload;
  const sibling = root.__childrenByName__?.sibling;
  if (!payload || !sibling) throw new Error('Expected both fields');
  const paths = () =>
    report.mock.calls
      .filter(([{ code }]) => code === FormWarningCode.NonJsonWholeValue)
      .map(([{ path }]) => path);

  dispatchSetValue(payload, { date: new Date(0) });
  expect(paths()).toEqual(['/payload']);
  report.mockClear();
  dispatchSetValue(sibling, 'edited');
  expect(paths()).toEqual([]);
  dispatchSetValue(payload, payload.__value__);
  expect(paths()).toEqual([]);
  dispatchSetValue(payload, { date: new Date(0) });
  expect(paths()).toEqual(['/payload']);
});

it('fires injectTo when an equal-time Date has a new identity', () => {
  const injectTo = vi.fn(() => ({}));
  const report = vi.fn<FormErrorReporter['report']>();
  const { root } = createDispatchTree(
    { type: 'object', options: { terminal: true }, controls: { injectTo } },
    undefined,
    undefined,
    { hasConsumer: () => true, report },
  );
  const original = new Date(0);
  dispatchMount(root, { date: original });
  injectTo.mockClear();

  dispatchSetValue(root, { date: original });
  expect(injectTo).not.toHaveBeenCalled();
  dispatchSetValue(root, { date: new Date(0) });
  expect(injectTo).toHaveBeenCalledTimes(1);
});
