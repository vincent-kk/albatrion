import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { Facets, Field } from './types';

/**
 * Identify type contributions that can affect a field's equation.
 * @param field - Target with its unconditional declaration, if any.
 * @param facets - Facets selected by an optional contribution.
 * @returns Whether the gate can affect the accepted types or explicitly reads its type target.
 */
export function canChangeTypes(field: Field, facets: Facets): boolean {
  const { types, schema } = facets;
  if (!types) return false;
  if (schema && hasOwnProperty(schema, 'type')) return true;
  if (field.template.active) return true;
  return (
    field.template.base.types?.some(
      (type) =>
        !types.includes(type) &&
        (type !== 'integer' || !types.includes('number')),
    ) ?? true
  );
}
