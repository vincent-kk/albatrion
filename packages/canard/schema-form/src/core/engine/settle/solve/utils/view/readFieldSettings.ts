import type { FieldReading } from '../../../types/solvedState';
import { isModelValue } from '../../../utils/readings/isModelValue';
import type { ProjectedField } from '../../types/projectedField';
import { readSelectedOptions } from '../selection/readSelectedOptions';

/**
 * Capture the winning value settings regardless of their present effect.
 * @param field - Field with its currently eligible authored declarations
 * @returns Selected defaults, formula identity and projection choices
 */
export const readFieldSettings = (
  field: ProjectedField,
): NonNullable<FieldReading['settings']> => {
  const defaultChoice = field.defaultChoice?.rule;
  const derivedChoice = field.derivedChoice;
  return {
    default:
      defaultChoice && isModelValue(defaultChoice.value)
        ? { declaration: defaultChoice.schemaPath, value: defaultChoice.value }
        : undefined,
    derived:
      typeof derivedChoice?.value === 'string'
        ? derivedChoice.schemaPath
        : undefined,
    projection: readSelectedOptions(field.facets),
  };
};
