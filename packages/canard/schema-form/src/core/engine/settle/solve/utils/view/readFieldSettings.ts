import type { FieldReading } from '../../../types/solvedState';
import { isModelValue } from '../../../utils/operation/isModelValue';
import type { ProjectedField } from '../../types/projectedField';
import { readSelectedControl } from '../selection/readSelectedControl';
import { readSelectedDefault } from '../selection/readSelectedDefault';
import { readSelectedOptions } from '../selection/readSelectedOptions';

/**
 * Capture the winning value settings regardless of their present effect.
 * @param field - Field with its currently eligible authored declarations
 * @returns Selected defaults, formula identity and projection choices
 */
export const readFieldSettings = (
  field: ProjectedField,
): NonNullable<FieldReading['settings']> => {
  const defaultChoice = readSelectedDefault(field.selected);
  const derivedChoice = readSelectedControl(field.selected, 'derived');
  return {
    default:
      defaultChoice && isModelValue(defaultChoice.value)
        ? { declaration: defaultChoice.schemaPath, value: defaultChoice.value }
        : undefined,
    derived:
      typeof derivedChoice?.value === 'string'
        ? derivedChoice.schemaPath
        : undefined,
    projection: readSelectedOptions(field.selected),
  };
};
