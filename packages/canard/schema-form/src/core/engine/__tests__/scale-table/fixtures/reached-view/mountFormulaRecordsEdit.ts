import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { ValidationMode } from '../../../../types/state';

/**
 * Mount an isolated computation in every record.
 * @param width - Selected record count
 * @param changesInput - Whether the control edits the actual formula input
 * @returns Installed form, single edit and expected published values.
 */
export function mountFormulaRecordsEdit(width: number, changesInput: boolean) {
  const values = Array.from({ length: width }, () => ({ input: 1, spare: 0, result: 2 }));
  const index = Math.floor(width / 2);
  const key = changesInput ? 'input' : 'spare';
  const value = changesInput ? 3 : 1;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        rows: { type: 'array', items: { type: 'object', properties: {
          input: { type: 'number' },
          spare: { type: 'number' },
          result: { type: 'number', controls: { derived: '../input * 2' } },
        } } },
      },
    },
    defaultValue: { rows: values },
    validationMode: ValidationMode.None,
  });
  return {
    root,
    path: ['rows', index, key],
    reached: [['rows', index, key], ...(changesInput ? [['rows', index, 'result']] : [])],
    value,
    expected: { rows: values.map((row, ordinal) => ordinal !== index ? row :
      changesInput ? { ...row, input: value, result: value * 2 } : { ...row, spare: value }) },
  };
}
