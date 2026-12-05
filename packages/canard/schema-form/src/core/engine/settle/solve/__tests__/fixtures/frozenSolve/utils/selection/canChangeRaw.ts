// Frozen from 5d8267fd8 for the independent Solve oracle.
import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { PropertyDeclaration } from '../../../../../../../blueprint/index';
import type { BoundGate } from '../../../../../types/boundGate';
import type { ProjectedField } from '../../../../../types/projectedField';
import { isFieldsActivePath } from './isFieldsActivePath';

/**
 * Identify gate effects visible to an exact pre-interpretation read.
 * @param field - Target and its other possible structural declarations
 * @param declaration - Contribution that could affect admission or a formula
 * @param gate - Bound clause and the prerequisites imposed by its declaration
 * @returns Whether this clause can change the raw channel at the target
 */
export const canChangeRaw = (
  field: ProjectedField,
  declaration: PropertyDeclaration,
  gate: BoundGate,
): boolean => {
  const { schema } = declaration;
  return (
    (declaration.role === 'declaration' &&
      !field.declarations.some(
        ({ role, gates }) => role === 'declaration' && !gates.length,
      )) ||
    (gate.prerequisites.length > 0 &&
      isFieldsActivePath(gate.gate.schemaPath)) ||
    (typeof schema === 'object' &&
      isPlainObject(schema.controls) &&
      hasOwnProperty(schema.controls, 'derived'))
  );
};
