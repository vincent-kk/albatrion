import { expect, it, vi } from 'vitest';

import { type FormErrorReporter, FormWarningCode } from '@/schema-form/errors';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchSetValue } from '../../dispatch';

it('isolates a cyclic schema default while unrelated handlers run', () => {
  const cycle: Record<string, unknown> = {};
  cycle.self = cycle;
  const inject = vi.fn(() => ({}));
  const report = vi.fn<FormErrorReporter['report']>();
  const { root } = createDispatchTree(
    {
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        trigger: { type: 'number', controls: { inject } },
        field: {
          type: 'object',
          default: cycle,
          controls: { active: '../enabled === true' },
        },
      },
    },
    undefined,
    undefined,
    { hasConsumer: () => true, report },
  );
  const warningPaths = () =>
    report.mock.calls
      .filter(([{ code }]) => code === FormWarningCode.NonJsonWholeValue)
      .map(([{ path }]) => path);

  expect(() =>
    dispatchMount(root, {
      enabled: true,
      trigger: 1,
    }),
  ).not.toThrow();
  expect(inject).toHaveBeenCalledTimes(1);
  expect(warningPaths()).toEqual(['/field']);

  const { trigger, enabled } = root.__childrenByName__ ?? {};
  if (!trigger || !enabled) throw new Error('Expected the controlling fields');
  dispatchSetValue(trigger, 2);
  expect(inject).toHaveBeenCalledTimes(2);
  expect(warningPaths()).toEqual(['/field']);
  dispatchSetValue(enabled, false);
  expect(warningPaths()).toEqual(['/field']);
});
