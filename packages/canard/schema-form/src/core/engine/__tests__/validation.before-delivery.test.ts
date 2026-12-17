import { afterEach, expect, it, vi } from 'vitest';

import { createValidationFrameClock } from '@/schema-form/__tests__/helpers/createValidationFrameClock';

import { type FieldNodeDelivery, FieldNodeEventType } from '../structures/record';
import { ValidationMode } from '../foundations/types/state';
import { dispatchMount, dispatchSetValue } from '../processes/dispatch';
import { createDispatchTree } from './fixtures/createDispatchTree';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('IR-6 W3 pending precedes the first synchronous value subscriber', async () => {
  const clock = createValidationFrameClock();
  const { root, runtime } = createDispatchTree({ type: 'string' }, undefined, {
    compile: () => () => [],
    compileGuard: () => () => true,
  });
  dispatchMount(root, 'old');
  runtime.validationMode = ValidationMode.OnChange;
  const reads: boolean[] = [];
  (runtime.listeners ??= new Map()).set(
    root,
    new Set([
      (event: FieldNodeDelivery) => {
        if (event.type & FieldNodeEventType.UpdateValue)
          reads.push(root.rootNode.runtime.isValidationPending ?? false);
      },
    ]),
  );
  dispatchSetValue(root, 'new');
  expect(reads).toEqual([true]);
  clock.frame();
  await clock.task();
  expect(root.rootNode.runtime.isValidationPending ?? false).toBe(false);
});

it('IR-6 W3 a delivery that cancels the automatic request releases its early hold', () => {
  createValidationFrameClock();
  const { root, runtime } = createDispatchTree({ type: 'string' }, undefined, {
    compile: () => () => [],
    compileGuard: () => () => true,
  });
  dispatchMount(root, 'old');
  runtime.validationMode = ValidationMode.OnChange;
  const reads: boolean[] = [];
  (runtime.listeners ??= new Map()).set(
    root,
    new Set([
      (event: FieldNodeDelivery) => {
        if (event.type & FieldNodeEventType.UpdateValue) {
          reads.push(root.rootNode.runtime.isValidationPending ?? false);
          runtime.validationMode = ValidationMode.None;
        }
      },
    ]),
  );
  dispatchSetValue(root, 'new');
  expect(reads).toEqual([true]);
  expect(root.rootNode.runtime.isValidationPending ?? false).toBe(false);
  expect(runtime.validationCadence).toBeUndefined();
});

it('IR-6 W3 a reverting chain does not release an earlier queued request', async () => {
  const clock = createValidationFrameClock();
  const { root, runtime } = createDispatchTree({ type: 'string' }, undefined, {
    compile: () => () => [],
    compileGuard: () => () => true,
  });
  dispatchMount(root, 'old');
  runtime.validationMode = ValidationMode.OnChange;
  dispatchSetValue(root, 'a');
  (runtime.listeners ??= new Map()).set(
    root,
    new Set([
      (event: FieldNodeDelivery) => {
        if (
          event.type & FieldNodeEventType.UpdateValue &&
          root.__outputValue__ === 'b'
        )
          dispatchSetValue(root, 'a');
      },
    ]),
  );
  dispatchSetValue(root, 'b');
  expect(root.__outputValue__).toBe('a');
  expect(root.rootNode.runtime.isValidationPending ?? false).toBe(true);
  clock.frame();
  await clock.task();
  expect(root.rootNode.runtime.isValidationPending ?? false).toBe(false);
});
