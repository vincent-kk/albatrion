// Frozen for judge W from src/core/engine/settle/utils/writes/writePath.ts at 544b08ba1.
import { isArray } from '@winglet/common-utils/filter';

import type { FieldPath } from '@/schema-form/core/engine/settle/types/address';
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import { isPlainValueObject } from '../readings/isPlainValueObject';
import { readPathValue } from '../readings/readPathValue';

/**
 * Overlay one local typed path as written, creating incompatible ancestors.
 * @param root - Working reading before the write
 * @param path - Token path resolved before application
 * @param value - Value supplied by this write, including a clear
 * @returns The working reading for later writes of the same step
 */
export function writePath(
  root: ModelValue,
  path: FieldPath,
  value: ModelValue,
): ModelValue {
  const [token, ...rest] = path;
  if (token === undefined) return value;
  const next = writePath(readPathValue(root, [token]), rest, value);
  if (typeof token === 'number') {
    const array = isArray(root) ? root.slice() : [];
    array[token] = next;
    return array;
  }
  const object = isPlainValueObject(root) ? root : {};
  return { ...object, [token]: next };
}
