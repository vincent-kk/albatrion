import type { SchemaTypeName } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import { interpretValue } from './interpretValue';

/**
 * Interpret a leaf source, preserving null as an installed empty item when it is not nullable.
 * @param value - Raw caller value or retained array position
 * @param types - Accepted types for the current item or field
 * @param path - Token address, where a numeric final token is an array position
 * @returns Local reading before output projection
 */
export const interpretFieldSource = (
  value: ModelValue,
  types: readonly SchemaTypeName[],
  path: FieldPath,
): ModelValue =>
  value === null &&
  typeof path.at(-1) === 'number' &&
  !types.includes('null') &&
  !types.includes('object') &&
  !types.includes('array')
    ? undefined
    : interpretValue(value, types);
