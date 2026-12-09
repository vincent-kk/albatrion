import { expect, it, vi } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { WriteOption } from '../../../types/value';
import {
  dispatchMount,
  dispatchResetSubtree,
  dispatchSetValue,
} from '../../../write';
import { callerWrite } from '../../utils/writes/callerWrite';
import { copyCallerInput } from '../../utils/writes/copyCallerInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

it('handler public writes are refused', () => {
  const attempt = vi.fn();
  const schema = {
    type: 'object',
    properties: {
      source: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) => {
            if (!value) return undefined;
            attempt();
            return { '/target': 'returned' };
          },
        },
      },
      other: {
        type: 'boolean',
        controls: {
          derived: '../source',
          injectTo: (value: unknown) =>
            value ? { '/otherTarget': 'other' } : undefined,
        },
      },
      target: { type: 'string' },
      otherTarget: { type: 'string' },
    },
  };
  const { root, blueprint } = createTestTree(schema, undefined);
  const state = createSettlementState(blueprint, {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  root.runtime.refuseSettlementCallbackWrite = (path) => {
    if (!state.refuseCallbackWrite) return false;
    state.refuseCallbackWrite(path);
    return true;
  };
  attempt.mockImplementation(() =>
    dispatchSetValue(root, { target: 'nested' }),
  );
  settle(state, {
    kind: 'load',
    scope: 'mount',
    value: copyCallerInput(
      { source: false, target: 'original' },
      state.blueprint.root,
    ),
    option: WriteOption.None,
  });
  const result = settle(state, {
    kind: 'write',
    write: callerWrite({ path: ['source'] }, true, WriteOption.None),
  });
  expect(attempt).toHaveBeenCalledOnce();
  expect(root.runtime.commitNumber).toBeUndefined();
  expect(result).toMatchObject({
    reports: [{ kind: 'handlerWriteRefused', path: '' }],
    published: {
      output: {
        source: true,
        other: true,
        target: 'original',
        otherTarget: 'other',
      },
    },
  });
  expect(state.refuseCallbackWrite).toBeUndefined();
});

it('refuses a whole handler return that writes through a retired reset target', () => {
  let attempt: (() => void) | undefined;
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      prior: { type: 'string', controls: { active: '../open' } },
      trigger: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) => {
            if (value !== true) return undefined;
            attempt?.();
            return { '/result': 'discarded' };
          },
        },
      },
      result: { type: 'string' },
    },
  };
  const report = vi.fn();
  const { root } = createDispatchTree(schema, undefined, undefined, {
    hasConsumer: () => true,
    report,
  });
  dispatchMount(root, { open: true, prior: 'held', result: 'kept' });
  const { prior, open, trigger } = root.__childrenByName__ ?? {};
  if (!prior || !open || !trigger) throw Error('Expected all public records');
  attempt = () => dispatchResetSubtree(prior);
  dispatchSetValue(open, false);
  expect(prior.isDetached).toBe(true);
  dispatchSetValue(trigger, true);
  expect(root.__outputValue__).toEqual({
    open: false,
    trigger: true,
    result: 'kept',
  });
  expect(report).toHaveBeenCalledWith(
    expect.objectContaining({
      level: 'warning',
      code: FormErrorCode.WriteInObserver,
      path: '/prior',
    }),
  );
});
