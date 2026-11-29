import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { SchemaTypeName } from '../../../../blueprint';
import type { ModelValue } from '../../../types/modelData';
import type { FieldSource } from '../../../types/sourceState';

/**
 * Select a retained channel without converting or changing the field's raw source.
 * @param source - Installed slot, possibly holding both container kinds
 * @param types - Selected type constraint of this occurrence
 * @returns Held raw data of the selected kind, or the unsplit source when no kind is selected
 */
export const readSelectedSourceValue = (
  { value, retainedContainers }: FieldSource,
  types: readonly SchemaTypeName[],
): ModelValue => {
  if (
    !retainedContainers ||
    (value !== undefined && !isPlainObject(value) && !isArray(value))
  )
    return value;
  if (
    types.includes('object') &&
    types.every((type) => type === 'object' || type === 'null')
  )
    return retainedContainers.object;
  if (
    types.includes('array') &&
    types.every((type) => type === 'array' || type === 'null')
  )
    return retainedContainers.array;
  return value;
};
