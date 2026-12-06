import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { ValidationMode } from '../../../../types/state';
import type { ReachedViewEdit } from './ReachedViewEdit';
import { createFormulaEligibilityForm } from './createFormulaEligibilityForm';

/**
 * Mount formula records with their settled values before measuring an unrelated write.
 * @param width - Number of installed records
 * @param variant - Authored variation of the common record fixture
 * @returns Mounted root, one scalar to edit and the same other output values.
 */
export function mountFormulaEligibilityEdit(
  width: number,
  variant: Parameters<typeof createFormulaEligibilityForm>[1],
): ReachedViewEdit {
  const index = Math.floor(width / 2);
  const { schema, value } = createFormulaEligibilityForm(width, variant);
  const root = nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: value,
    validationMode: ValidationMode.None,
  });
  const warm = root.find('/rows/0/spare');
  if (!warm) throw new Error('Missing the mounted eligibility trial scalar');
  warm.setValue(1);
  const installed = root.outputValue;
  if (typeof installed !== 'object' || installed === null || !('rows' in installed) || !Array.isArray(installed.rows))
    throw new Error('Missing the selected eligibility trial records');
  return {
    root,
    path: ['rows', index, 'spare'],
    reached: [['rows', index, 'spare']],
    value: 2,
    expected: {
      ...installed,
      rows: installed.rows.map((record, ordinal) => ordinal === index ? { ...record, spare: 2 } : record),
    },
  };
}
