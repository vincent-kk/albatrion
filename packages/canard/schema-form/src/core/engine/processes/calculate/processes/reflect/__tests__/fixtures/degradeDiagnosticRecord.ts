import { expect, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { FormErrorCode } from '@/schema-form/errors';

import {
  diagnosticRecordSchema as schema,
  diagnosticRecordValue as value,
} from '../../../../../../../../__tests__/fixtures/diagnosticRecordForm';
import { step } from '../../../../../../__tests__/step-reference/step';

/** Publish a failed first Solve and return the earlier handles and oracle state. */
export function degradeDiagnosticRecord() {
  const report = vi.fn();
  const root = nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: value,
    errorReporter: { hasConsumer: () => true, report },
  });
  let reference = step(schema, undefined, { kind: 'load', value });
  const held = root.find('/manual')!;
  const selected = root.find('/selected')!;
  const instance = reference.readings.get('/manual')!.instance;
  const selectedInstance = reference.readings.get('/selected')!.instance;
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  held.setValue(999);
  reference = step(schema, reference.state, {
    kind: 'setHeld',
    instance,
    value: 999,
  });
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  expect(() => root.find('/go')!.setValue(true)).toThrow(
    expect.objectContaining({ code: FormErrorCode.BudgetExceeded }),
  );
  reference = step(schema, reference.state, { path: '/go', value: true });
  expect(reference.error?.kind).toBe('solve');
  // A write that exceeds the budget is refused whole, so the form before it stays.
  expect(root.outputValue).toEqual({
    go: false,
    stop: false,
    p: 42,
    copy: 42,
    rate: 1,
    manual: 999,
    selected: 3,
  });
  report.mockClear();
  return {
    root,
    held,
    selected,
    instance,
    selectedInstance,
    reference,
    report,
  };
}
