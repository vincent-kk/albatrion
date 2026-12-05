import type { FieldReading } from '../../../types/solvedState';
import type { DerivedResult } from '../../types/derivedResult';
import type { ProjectedField } from '../../types/projectedField';
import { readSelectedOptions } from '../selection/readSelectedOptions';

/**
 * Capture the selected value settings and the established formula identity.
 * @param field - Field with its currently eligible authored declarations
 * @param computation - This solve's formula result for the field's slot
 * @param heldKey - Last successful key held for the field's current lifetime
 * @param certified - Selected predecessor setting proved unchanged by the final register delta
 * @returns Selected defaults, formula identity and projection choices
 */
export const readFieldSettings = (
  field: ProjectedField,
  computation: DerivedResult | undefined,
  heldKey: DerivedResult['key'] | undefined,
  certified?: Pick<NonNullable<FieldReading['settings']>, 'derived'>,
): NonNullable<FieldReading['settings']> => {
  const defaultChoice = field.defaultChoice?.rule;
  const derivedChoice = field.derivedChoice;
  return {
    default: defaultChoice && {
      declaration: defaultChoice.schemaPath,
      value: defaultChoice.value,
    },
    derived: certified ? certified.derived :
      typeof derivedChoice?.value === 'string' &&
      (computation?.key.declaration !== derivedChoice.schemaPath ||
        computation.evaluation?.error === undefined ||
        heldKey?.declaration === derivedChoice.schemaPath)
        ? derivedChoice.schemaPath
        : undefined,
    projection: readSelectedOptions(field.facets),
  };
};
