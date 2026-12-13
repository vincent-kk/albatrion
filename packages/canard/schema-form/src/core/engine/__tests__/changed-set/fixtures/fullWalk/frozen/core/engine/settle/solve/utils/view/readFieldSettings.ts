// Frozen for judge W from src/core/engine/settle/solve/utils/view/readFieldSettings.ts at 544b08ba1.
import type { FieldReading } from '@/schema-form/core/engine/settle/types/solvedState';
import type { DerivedResult } from '@/schema-form/core/engine/settle/solve/types/derivedResult';
import type { ProjectedField } from '@/schema-form/core/engine/settle/solve/types/projectedField';
import { readSelectedOptions } from '../selection/readSelectedOptions';

/**
 * Capture the selected value settings and the established formula identity.
 * @param field - Field with its currently eligible authored declarations
 * @param computation - This solve's formula result for the field's slot
 * @param heldKey - Last successful key held for the field's current lifetime
 * @returns Selected defaults, formula identity and projection choices
 */
export const readFieldSettings = (
  field: ProjectedField,
  computation: DerivedResult | undefined,
  heldKey: DerivedResult['key'] | undefined,
): NonNullable<FieldReading['settings']> => {
  const defaultChoice = field.defaultChoice?.rule;
  const derivedChoice = field.derivedChoice;
  return {
    default: defaultChoice && {
      declaration: defaultChoice.schemaPath,
      value: defaultChoice.value,
    },
    derived:
      typeof derivedChoice?.value === 'string' &&
      (computation?.key.declaration !== derivedChoice.schemaPath ||
        computation.evaluation?.error === undefined ||
        heldKey?.declaration === derivedChoice.schemaPath)
        ? derivedChoice.schemaPath
        : undefined,
    projection: readSelectedOptions(field.facets),
  };
};
