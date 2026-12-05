import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { ValidationMode } from '../../../../types/state';

/**
 * Mount one real presentation expression per record and edit an unreferenced sibling.
 * @param width - Installed record count
 * @returns The exact leaf edit and expected public output of this trial.
 */
export function mountFlagRecordsEdit(width: number) {
  const values = Array.from({ length: width }, () => ({ value: 1, unrelated: 0, display: 'kept' }));
  const index = Math.floor(width / 2);
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              value: { type: 'number' },
              unrelated: { type: 'number' },
              display: { type: 'string', controls: { visible: '../value === 1' } },
            },
          },
        },
      },
    },
    defaultValue: { rows: values },
    validationMode: ValidationMode.None,
  });
  return {
    root,
    path: ['rows', index, 'unrelated'],
    reached: [['rows', index, 'unrelated']],
    value: 1,
    expected: { rows: values.map((value, position) => position === index ? { ...value, unrelated: 1 } : value) },
  };
}
