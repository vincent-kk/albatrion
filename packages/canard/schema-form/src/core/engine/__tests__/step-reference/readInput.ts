import { isArray } from '@winglet/common-utils/filter';

import { convertScalar } from './readInput/convertScalar';
import type { Kind, Value } from './types';

/**
 * Interpret a raw source with the engine's type-list conversion table.
 * @param value - Raw source retained independently of narrowing.
 * @param types - Currently accepted kinds.
 * @returns A native member, a scalar reading, or absence.
 */
export function readInput(value: Value, types: readonly Kind[]): Value {
  if (value === undefined || types.some((type) => member(value, type)))
    return value;
  return convertScalar(value, types);
}

/**
 * Check kind membership without conversion.
 * @param value - Raw input or one candidate conversion.
 * @param type - Allowed kind being checked.
 * @returns Whether the input belongs to that kind.
 */
function member(value: Value, type: Kind): boolean {
  if (type === 'number' || type === 'integer')
    return typeof value === 'number' && Number.isFinite(value);
  if (type === 'object')
    return value !== null && typeof value === 'object' && !isArray(value);
  if (type === 'array') return isArray(value);
  if (type === 'null') return value === null;
  return typeof value === type;
}
