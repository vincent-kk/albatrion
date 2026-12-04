// Frozen from 5d8267fd8 for the independent Solve oracle.
import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { BoundDeclaration } from '../../../../../types/boundDeclaration';
import { hasTypeEffect } from './hasTypeEffect';

/**
 * Determine whether an overlay can change its own field's equation.
 * @param declaration - One potential contribution to the field
 * @returns Whether it has a type, formula or projection setting
 */
export const hasValueFacet = (declaration: BoundDeclaration): boolean => {
  const { schema } = declaration;
  if (typeof schema !== 'object') return false;
  const { options, controls } = schema;
  return (
    hasTypeEffect(declaration) ||
    schema.nullable !== undefined ||
    (isPlainObject(options) &&
      ['omitEmpty', 'omitTrailingEmpty'].some((name) =>
        hasOwnProperty(options, name),
      )) ||
    (isPlainObject(controls) && hasOwnProperty(controls, 'derived'))
  );
};
