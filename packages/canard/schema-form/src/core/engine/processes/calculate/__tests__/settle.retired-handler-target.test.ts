import { expect, it, vi } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import {
  dispatchMount,
  dispatchResetSubtree,
  dispatchSetValue,
} from '../../dispatch';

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
