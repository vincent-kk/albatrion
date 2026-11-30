import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import { readPathValue } from '../../../utils/readings/readPathValue';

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
  const object = isPlainObject<Readonly<Record<string, ModelValue>>>(root)
    ? root
    : {};
  return { ...object, [token]: next };
}
