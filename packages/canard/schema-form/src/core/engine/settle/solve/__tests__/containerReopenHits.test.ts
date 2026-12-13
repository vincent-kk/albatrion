import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';

import { ValidationMode } from '../../../types/state';
import { CheckpointRows } from '../utils/projection/candidate/rows/CheckpointRows';

/*
 * A container whose selected branch adds `required` is still reopened from its checkpoint row on the
 * operations after the switch, with a fixed number of rows recorded whatever the width.
 */

const reopened = vi.hoisted(() => ({ count: 0 }));

vi.mock('../utils/projection/candidate/children/readCheckpointContainer', async (importOriginal) => {
  const actual = await importOriginal<
    typeof import('../utils/projection/candidate/children/readCheckpointContainer')
  >();
  return {
    readCheckpointContainer: (...args: Parameters<typeof actual.readCheckpointContainer>) => {
      const container = actual.readCheckpointContainer(...args);
      if (container) reopened.count++;
      return container;
    },
  };
});

/**
 * Count reopen hits (the root, and the container when it is nested) and recorded rows per sibling
 * write after the branch is selected.
 * @param width - Number of plain siblings beside the switch inside the container
 * @param pointer - Address of the container: the root or a property of it
 * @returns Per operation, the reopen hits and the recorded rows, and the branch field's required mark
 */
const measure = (width: number, pointer: '' | '/box') => {
  const siblings = Object.fromEntries(
    Array.from({ length: width }, (_, index) => ['v' + index, { type: 'number' }]),
  );
  const container = {
    type: 'object',
    properties: { on: { type: 'boolean' }, s: { type: 'number' }, ...siblings },
    if: { properties: { on: { const: true } }, required: ['on'] },
    then: { properties: { t: { type: 'number' } }, required: ['t'] },
  };
  const jsonSchema: object = pointer === '' ? container : { type: 'object', properties: { box: container } };
  const root = nodeFromJSONSchema({
    jsonSchema,
    defaultValue: pointer === '' ? { on: false } : { box: { on: false } },
    validationMode: ValidationMode.None,
    validator: createTestValidator(),
  });
  const node = (path: string) => {
    const found = root.find(pointer + path);
    if (!found) throw new Error(`Missing field ${pointer + path}`);
    return found;
  };
  node('/on').setValue(true);
  const records = vi.spyOn(CheckpointRows.prototype, 'record');
  try {
    return [1, 2, 3].map((value) => {
      reopened.count = 0;
      records.mockClear();
      node('/s').setValue(value);
      return { reopened: reopened.count, records: records.mock.calls.length, isRequired: node('/t').isRequired };
    });
  } finally {
    records.mockRestore();
  }
};

it('reopens a container under a selected required branch at fixed cost per sibling write', () => {
  const report = [16, 64, 256].map((width) => ({
    width,
    root: measure(width, ''),
    nested: measure(width, '/box'),
  }));
  const perOperation = (reopenedCount: number, records: number) =>
    [1, 2, 3].map(() => ({ reopened: reopenedCount, records, isRequired: true }));
  expect(report).toEqual([16, 64, 256].map((width) => ({
    width,
    root: perOperation(1, 2),
    nested: perOperation(2, 3),
  })));
});
