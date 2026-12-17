import { expect, it } from 'vitest';

import {
  isFieldNodeDetached,
  reloadFieldNodeForm,
  writeFieldNodeInput,
} from '@/schema-form/core/surface';
import { FormErrorCode, FormWarningCode } from '@/schema-form/errors';

import {
  diagnosticRecordSchema as schema,
  diagnosticRecordValue as value,
} from '../../../../../../../__tests__/fixtures/diagnosticRecordForm';
import { step } from '../../../../../__tests__/step-reference/step';
import { degradeDiagnosticRecord } from './fixtures/degradeDiagnosticRecord';

it('keeps records whose baseline instances are hidden by diagnostic publication', () => {
  const {
    root,
    held,
    selected,
    instance,
    selectedInstance,
    reference,
    report,
  } = degradeDiagnosticRecord();
  expect(root.find('/manual')).toBeNull();
  expect(held.isActive).toBe(false);
  expect(isFieldNodeDetached(held)).toBe(false);
  expect(root.find('/selected')).toBeNull();
  expect(selected.isActive).toBe(false);
  expect(isFieldNodeDetached(selected)).toBe(false);

  root.find('/go')!.setValue(false);
  let recovered = step(schema, reference.state, { path: '/go', value: false });
  expect(root.outputValue).toEqual(recovered.readings.get('')?.output);
  expect(recovered.readings.get('/manual')?.instance).toBe(instance);
  expect(recovered.readings.get('/selected')?.instance).toBe(selectedInstance);
  expect(root.find('/manual') === held).toBe(true);
  expect(root.find('/selected') === selected).toBe(true);

  held.setValue(123);
  recovered = step(schema, recovered.state, {
    kind: 'setHeld',
    instance,
    value: 123,
  });
  expect(root.outputValue).toEqual(recovered.readings.get('')?.output);
  expect(held.value).toBe(123);
  writeFieldNodeInput(held, 77);
  recovered = step(schema, recovered.state, {
    kind: 'setHeld',
    instance,
    value: 77,
  });
  expect(root.outputValue).toEqual(recovered.readings.get('')?.output);
  expect(held.value).toBe(77);
  expect(report).not.toHaveBeenCalledWith(
    expect.objectContaining({ code: FormWarningCode.DetachedNodeWrite }),
  );
});

it.each(['setValue', 'input'] as const)(
  'accepts a held %s write while the published diagnostic hides the field',
  (entry) => {
    const { root, held, instance, reference, report } =
      degradeDiagnosticRecord();
    const written = step(schema, reference.state, {
      kind: 'setHeld',
      instance,
      value: 5,
    });
    expect(written.warnings).toBeUndefined();
    expect(written.error?.kind).toBe('solve');
    const apply = () =>
      entry === 'input' ? writeFieldNodeInput(held, 5) : held.setValue(5);
    expect(apply).toThrow(
      expect.objectContaining({ code: FormErrorCode.BudgetExceeded }),
    );
    expect(root.outputValue).toEqual(written.readings.get('')?.output);
    expect(root.find('/manual')).toBeNull();
    expect(report).not.toHaveBeenCalledWith(
      expect.objectContaining({ code: FormWarningCode.DetachedNodeWrite }),
    );
    root.find('/go')!.setValue(false);
    const recovered = step(schema, written.state, {
      path: '/go',
      value: false,
    });
    expect(root.outputValue).toEqual(recovered.readings.get('')?.output);
    expect(root.find('/manual') === held).toBe(true);
    expect(held.value).toBe(5);
  },
);

it.each(['commit', 'load'] as const)(
  'retires a hidden record when a successful %s removes its instance',
  (boundary) => {
    const { root, held, instance, reference, report } =
      degradeDiagnosticRecord();
    expect(isFieldNodeDetached(held)).toBe(false);
    const nextValue = { ...value, stop: true };
    if (boundary === 'load') reloadFieldNodeForm(root, nextValue);
    else root.find('/stop')!.setValue(true);
    const removed = step(
      schema,
      reference.state,
      boundary === 'load'
        ? { kind: 'load', value: nextValue }
        : { path: '/stop', value: true },
    );
    expect(removed.error).toBeUndefined();
    expect(root.outputValue).toEqual(removed.readings.get('')?.output);
    expect(root.find('/manual')).toBeNull();
    expect(held.isActive).toBe(false);
    expect(isFieldNodeDetached(held)).toBe(true);
    report.mockClear();
    held.setValue(123);
    const refused = step(schema, removed.state, {
      kind: 'setHeld',
      instance,
      value: 123,
    });
    expect(refused.warnings).toEqual(['detached-write']);
    expect(root.outputValue).toEqual(refused.readings.get('')?.output);
    expect(report).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        code: FormWarningCode.DetachedNodeWrite,
        path: '/manual',
      }),
    );
  },
);
