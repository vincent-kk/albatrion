import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { ModelLeaf } from '../../types/modelData';

/**
 * Identify data that has no model children and is kept by identity.
 * @param value - Value presented at the input boundary
 * @returns Whether the value is outside the two traversed container kinds
 */
export function isModelLeaf(value: unknown): value is ModelLeaf {
  return !isArray(value) && !isPlainObject(value);
}
