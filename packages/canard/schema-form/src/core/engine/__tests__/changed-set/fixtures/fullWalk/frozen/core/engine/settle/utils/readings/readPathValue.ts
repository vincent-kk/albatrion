// Frozen for judge W from src/core/engine/settle/utils/readings/readPathValue.ts at 544b08ba1.
import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { FieldPath } from '@/schema-form/core/engine/settle/types/address';
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import { isPlainValueObject } from './isPlainValueObject';

/**
 * Read a source portion by its typed address, including declared own keys.
 * @param source - Compound source or scalar at the start of the path
 * @param path - Tokens below the source
 * @returns Held child portion or absence
 */
export const readPathValue = (
  source: ModelValue,
  path: FieldPath,
): ModelValue => {
  let value = source;
  for (const token of path) {
    if (
      typeof token === 'number' &&
      isArray(value) &&
      hasOwnProperty(value, token)
    )
      value = value[token];
    else if (
      typeof token === 'string' &&
      isPlainValueObject(value) &&
      hasOwnProperty(value, token)
    )
      value = value[token];
    else return undefined;
  }
  return value;
};
