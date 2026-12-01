import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { BoundDeclaration } from '../../types/boundDeclaration';
import { hasTypeEffect } from './hasTypeEffect';

/**
 * Determine whether an overlay can change its own field's equation.
 * @param declaration - One potential contribution to the field
 * @returns Whether it has a type, formula, default or projection setting
 */
export const hasValueFacet = (declaration: BoundDeclaration): boolean => {
  const { schema } = declaration;
  if (typeof schema !== 'object') return false;
  const { options, controls } = schema;
  return (
    hasTypeEffect(declaration) ||
    hasOwnProperty(schema, 'default') ||
    (isPlainObject(options) &&
      ['omitEmpty', 'omitTrailingEmpty'].some((name) =>
        hasOwnProperty(options, name),
      )) ||
    (isPlainObject(controls) &&
      ['derived', 'default'].some((name) => hasOwnProperty(controls, name)))
  );
};
