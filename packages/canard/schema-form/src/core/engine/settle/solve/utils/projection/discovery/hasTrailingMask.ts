import { isPlainObject } from '@winglet/common-utils/filter';

import type { ProjectedField } from '../../../types/projectedField';

/**
 * Check whether this projected route has a declaration that can trim positions.
 * @param field - Current field, including its dormant declarations
 * @returns Whether the address can mask a suffix while solving
 */
export function hasTrailingMask(field: ProjectedField): boolean {
  return field.types.includes('array') &&
    field.declarations.some(({ schema }) =>
      typeof schema === 'object' &&
      isPlainObject(schema.options) &&
      schema.options.omitTrailingEmpty === true,
    );
}
