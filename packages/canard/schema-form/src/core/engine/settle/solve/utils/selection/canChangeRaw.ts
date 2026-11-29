import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { BlueprintGate, PropertyDeclaration } from '../../../../blueprint';
import type { ProjectedField } from '../../types/projectedField';

/**
 * Identify gate effects visible to an exact pre-interpretation read.
 * @param field - Target and its other possible structural declarations
 * @param declaration - Contribution that could affect admission, a mask or a formula
 * @param gate - One clause of the contribution's selection
 * @returns Whether this clause can change the raw channel at the target
 */
export const canChangeRaw = (
  field: ProjectedField,
  declaration: PropertyDeclaration,
  gate: BlueprintGate,
): boolean => {
  const { schema } = declaration;
  return (
    (declaration.role === 'declaration' &&
      !field.declarations.some(
        ({ role, gates }) => role === 'declaration' && !gates.length,
      )) ||
    gate.appliesWhen !== undefined ||
    (typeof schema === 'object' &&
      ((isPlainObject(schema.options) &&
        (hasOwnProperty(schema.options, 'omitEmpty') ||
          hasOwnProperty(schema.options, 'omitTrailingEmpty'))) ||
        (isPlainObject(schema.controls) &&
          hasOwnProperty(schema.controls, 'derived'))))
  );
};
