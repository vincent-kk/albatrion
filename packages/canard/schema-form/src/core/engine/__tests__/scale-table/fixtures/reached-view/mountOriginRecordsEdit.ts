import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { ValidationMode } from '../../../../types/state';

/**
 * Install the value and held key of a compound formula in each record.
 * @param width - Number of installed records
 * @returns Fixed form, unrelated scalar edit and its expected output.
 */
export function mountOriginRecordsEdit(width: number) {
  const values = Array.from({ length: width }, () => ({ input: 1, spare: 0, result: { value: 2 } }));
  const index = Math.floor(width / 2);
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        rows: { type: 'array', items: { type: 'object', properties: {
          input: { type: 'number' },
          spare: { type: 'number' },
          result: {
            type: 'object',
            controls: { derived: '({ value: ../input * 2 })' },
            properties: { value: { type: 'number' } },
          },
        } } },
      },
    },
    defaultValue: { rows: values },
    validationMode: ValidationMode.None,
  });
  const warm = root.find('/rows/0/spare');
  if (!warm) throw new Error('Missing the mounted origin trial scalar');
  warm.setValue(1);
  return {
    root,
    path: ['rows', index, 'spare'],
    reached: [['rows', index, 'spare']],
    value: 2,
    expected: { rows: values.map((row, ordinal) => ({ ...row, spare: ordinal === index ? 2 : ordinal === 0 ? 1 : 0 })) },
  };
}
