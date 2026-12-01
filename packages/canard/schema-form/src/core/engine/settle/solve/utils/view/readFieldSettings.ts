import type { FieldReading } from '../../../types/solvedState';
import { isModelValue } from '../../../utils/readings/isModelValue';
import type { DerivedResult } from '../../types/derivedResult';
import type { ProjectedField } from '../../types/projectedField';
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
    default:
      defaultChoice && isModelValue(defaultChoice.value)
        ? { declaration: defaultChoice.schemaPath, value: defaultChoice.value }
        : undefined,
    derived:
      typeof derivedChoice?.value === 'string' &&
      (!derivedChoice.declaration.tupleElement ||
        computation?.key.declaration !== derivedChoice.schemaPath ||
        computation.evaluation?.error === undefined ||
        heldKey?.declaration === derivedChoice.schemaPath)
        ? derivedChoice.schemaPath
        : undefined,
    projection: readSelectedOptions(field.facets),
  };
};
