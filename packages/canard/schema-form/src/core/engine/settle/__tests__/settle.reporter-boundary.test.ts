import { afterEach, expect, it, vi } from 'vitest';

import { ValidationMode } from '@/schema-form/core/engine/types/state';
import { WriteOption } from '@/schema-form/core/engine/types/value';
import { FormWarningCode } from '@/schema-form/errors';
import type { FormErrorReporter } from '@/schema-form/errors';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { dispatchMount } from '../../write';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../entries';

// filid:contract settle-reporter-boundary

afterEach(() => vi.restoreAllMocks());

it('ERROR-019 delivers missing-validator warnings after the mount commits', () => {
  const createReportedTree = () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        value: { type: 'string', default: 'ready' },
      },
      if: { required: ['value'] },
      then: {
        properties: {
          conditional: { type: 'string' },
        },
      },
    });
    root.runtime.validator = undefined;
    root.runtime.validationMode = ValidationMode.OnChange;
    const observed: unknown[] = [];
    const report = vi.fn<FormErrorReporter['report']>(() =>
      observed.push({
        value: root.__value__,
        commit: root.runtime.commitNumber,
        initialized: root.__isDeliveryInitialized__,
      }),
    );
    root.runtime.errorReporter = { hasConsumer: () => true, report };
    return { root, observed, report };
  };
  const settled = createReportedTree();
  loadFieldNodeAtMount(settled.root, undefined, WriteOption.Overwrite);
  expect(settled.root.__value__).toEqual({ value: 'ready' });
  expect(settled.root.runtime.commitNumber).toBe(1);
  expect(settled.report).not.toHaveBeenCalled();
  expect(settled.observed).toEqual([]);
  const { root, observed, report } = createReportedTree();
  dispatchMount(root, undefined, WriteOption.Overwrite);
  expect(root.__value__).toEqual({ value: 'ready' });
  expect(root.runtime.commitNumber).toBe(1);
  expect(observed).toEqual([
    { value: { value: 'ready' }, commit: 1, initialized: true },
    { value: { value: 'ready' }, commit: 1, initialized: true },
  ]);
  expect(report.mock.calls.map(([record]) => record.code)).toEqual([
    'SCHEMA_FORM_WARNING.VALIDATOR_MISSING',
    'SCHEMA_FORM_WARNING.CONDITIONAL_SCHEMA_WITHOUT_VALIDATOR',
  ]);
});

it('ERROR-019 retains non-JSON whole-value warnings until the owning chain delivers', () => {
  const { root } = createTestTree({ type: 'object' }, undefined, {
    isTerminal: () => true,
  });
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const value = { callback: () => undefined };
  loadFieldNodeAtMount(root, value, WriteOption.Overwrite);
  expect(warning).not.toHaveBeenCalled();
  expect(root.runtime.commitNumber).toBe(1);
  expect(
    [...(root.runtime.pendingWarningRecords?.values() ?? [])].map(
      (record) => record.code,
    ),
  ).toEqual(['SCHEMA_FORM_WARNING.NON_JSON_WHOLE_VALUE']);
});

it.each([
  { mode: 'public', useSelectedStrategy: false },
  { mode: 'selected', useSelectedStrategy: true },
])(
  'reports one whole-value warning for an accepted Date at $mode mount',
  ({ useSelectedStrategy }) => {
    const { root } = createTestTree(
      {
        type: 'object',
        properties: {
          close: { type: 'boolean' },
          p: {
            type: 'object',
            ...(useSelectedStrategy
              ? {
                  allOf: [
                    {
                      controls: { active: '../close' },
                      options: { terminal: true },
                    },
                  ],
                }
              : { options: { terminal: true } }),
          },
        },
      },
      undefined,
      { useSelectedStrategy },
    );
    const report = vi.fn<FormErrorReporter['report']>();
    root.runtime.errorReporter = { hasConsumer: () => true, report };
    const value = new Date(0);

    dispatchMount(root, { close: true, p: value }, WriteOption.Overwrite);

    const field = root.__childrenByName__!.p;
    expect(field.behavior.strategy).toBe('terminal');
    expect(field.__value__).toBe(value);
    expect(
      report.mock.calls.map(([{ code, path }]) => ({ code, path })),
    ).toEqual([{ code: FormWarningCode.NonJsonWholeValue, path: '/p' }]);
  },
);
