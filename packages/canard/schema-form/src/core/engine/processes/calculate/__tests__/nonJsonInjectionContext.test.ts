import { expect, it, vi } from 'vitest';

import { type FormErrorReporter, FormWarningCode } from '@/schema-form/errors';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchSetValue } from '../../dispatch';

it.each(['default', 'inactiveValue'])(
  'isolates a cyclic schema %s while unrelated handlers run',
  (setting) => {
    const cycle: Record<string, unknown> = {};
    cycle.self = cycle;
    const injectTo = vi.fn(() => ({}));
    const report = vi.fn<FormErrorReporter['report']>();
    const { root } = createDispatchTree(
      {
        type: 'object',
        properties: {
          enabled: { type: 'boolean' },
          trigger: { type: 'number', controls: { injectTo } },
          field: {
            type: 'object',
            ...(setting === 'default' && { default: cycle }),
            controls: {
              active: '../enabled === true',
              ...(setting === 'inactiveValue' && { inactiveValue: cycle }),
            },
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
        ...(setting === 'inactiveValue' && { field: { kept: 1 } }),
      }),
    ).not.toThrow();
    expect(injectTo).toHaveBeenCalledTimes(1);
    expect(warningPaths()).toEqual(setting === 'default' ? ['/field'] : []);

    const { trigger, enabled } = root.__childrenByName__ ?? {};
    if (!trigger || !enabled)
      throw new Error('Expected the controlling fields');
    dispatchSetValue(trigger, 2);
    expect(injectTo).toHaveBeenCalledTimes(2);
    expect(warningPaths()).toEqual(setting === 'default' ? ['/field'] : []);
    dispatchSetValue(enabled, false);
    expect(warningPaths()).toEqual(['/field']);
  },
);
