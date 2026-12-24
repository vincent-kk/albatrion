import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { FieldNodeState } from '@/schema-form/core/engine/foundations/types/state';
import {
  isFieldNodeDetached,
  reloadFieldNodeForm,
  writeFieldNodeInput,
} from '@/schema-form/core/surface';
import { FormErrorCode, FormWarningCode } from '@/schema-form/errors';

import {
  diagnosticRecordSchema,
  diagnosticRecordValue,
} from '../../../../../../../__tests__/fixtures/diagnosticRecordForm';
import { step } from '../../../../../__tests__/step-reference/step';

/** A derived leaf and a stored leaf inside a branch, under a form whose go flag exceeds the budget. */
const schema = {
  ...diagnosticRecordSchema,
  properties: {
    ...diagnosticRecordSchema.properties,
    box: {
      type: 'object',
      controls: { active: '../copy !== "never"' },
      properties: { a: { type: 'number' } },
    },
  },
} as const;

/** Loaded values read through the held nodes before and during degradation. */
const value = { ...diagnosticRecordValue, box: { a: 1 } };

/**
 * Mount an edited field and optionally publish a failed first Solve.
 * @param isDegraded - Whether to exhaust the Solve budget before returning
 * @returns Mounted records, the matching oracle state and the report spy
 */
function mount(isDegraded: boolean) {
  const report = vi.fn();
  const root = nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: value,
    errorReporter: { hasConsumer: () => true, report },
  });
  const manual = root.find('/manual')!;
  const nested = root.find('/box/a')!;
  let reference = step(schema, undefined, { kind: 'load', value });
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  manual.setState({ [FieldNodeState.Edited]: true });
  if (isDegraded) {
    expect(() => root.find('/go')!.setValue(true)).toThrow(
      expect.objectContaining({ code: FormErrorCode.BudgetExceeded }),
    );
    reference = step(schema, reference.state, { path: '/go', value: true });
    expect(reference.error?.kind).toBe('solve');
    expect(root.outputValue).toEqual({
      go: false,
      stop: false,
      p: 42,
      copy: 42,
      rate: 1,
      manual: 10,
      selected: 3,
      box: { a: 1 },
    });
    expect(root.find('/manual') === manual).toBe(true);
    expect(root.find('/box/a') === nested).toBe(true);
  }
  return { root, manual, nested, reference, report };
}

it.each([
  {
    path: '/manual',
    entry: 'setValue',
    previous: 10,
    written: { manual: 40, box: { a: 1 } },
  },
  {
    path: '/box/a',
    entry: 'input',
    previous: 1,
    written: { manual: 10, box: { a: 40 } },
  },
])('passes the held reading to the $entry updater at $path', (test) => {
  const { root, manual, nested, reference } = mount(true);
  const held = test.entry === 'input' ? nested : manual;
  expect(held.value).toBe(test.previous);
  const updater = vi.fn(() => 40);
  const referenceUpdater = vi.fn(() => 40);
  const updated = step(schema, reference.state, {
    kind: 'update',
    path: test.path,
    update: referenceUpdater,
  });
  expect(() =>
    test.entry === 'input'
      ? writeFieldNodeInput(held, updater)
      : held.setValue(updater),
  ).not.toThrow();
  expect(updated.error?.kind).toBe('solve');
  expect(referenceUpdater).toHaveBeenCalledExactlyOnceWith(test.previous);
  expect(updater).toHaveBeenCalledExactlyOnceWith(test.previous);
  const expected = {
    go: false,
    stop: false,
    p: 42,
    copy: 42,
    rate: 1,
    selected: 3,
    ...test.written,
  };
  expect(root.outputValue).toEqual(expected);

  root.find('/go')!.setValue(false);
  expect(root.outputValue).toEqual(expected);
  expect(root.find(test.path) === held).toBe(true);
  expect(held.value).toBe(40);
});

it.each([false, true])(
  'reuses the record at a surviving place on whole load (degraded: %s)',
  (isDegraded) => {
    const { root, manual, reference, report } = mount(isDegraded);
    expect(manual.isEdited).toBe(true);
    const nextValue = { ...value, rate: 3 };
    reloadFieldNodeForm(root, nextValue);
    const loaded = step(schema, reference.state, {
      kind: 'load',
      value: nextValue,
    });
    expect(root.outputValue).toEqual(loaded.readings.get('')?.output);
    expect(root.find('/manual') === manual).toBe(true);
    expect(isFieldNodeDetached(manual)).toBe(false);
    expect(manual.isEdited).toBe(false);
    expect(manual.value).toBe(30);

    report.mockClear();
    manual.setValue(123);
    const updated = step(schema, loaded.state, { path: '/manual', value: 123 });
    expect(root.outputValue).toEqual(updated.readings.get('')?.output);
    expect(manual.value).toBe(123);
    expect(report).not.toHaveBeenCalled();
  },
);

it.each([false, true])(
  'retires the record at a missing place on whole load (degraded: %s)',
  (isDegraded) => {
    const { root, manual, reference, report } = mount(isDegraded);
    const nextValue = { ...value, stop: true };
    reloadFieldNodeForm(root, nextValue);
    const loaded = step(schema, reference.state, {
      kind: 'load',
      value: nextValue,
    });
    expect(root.outputValue).toEqual(loaded.readings.get('')?.output);
    expect(root.find('/manual')).toBeNull();
    expect(isFieldNodeDetached(manual)).toBe(true);

    report.mockClear();
    manual.setValue(123);
    expect(root.outputValue).toEqual(loaded.readings.get('')?.output);
    expect(report).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        code: FormWarningCode.DetachedNodeWrite,
        path: '/manual',
      }),
    );
  },
);
