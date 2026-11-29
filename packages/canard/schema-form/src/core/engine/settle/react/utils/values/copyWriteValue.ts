import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { ModelValue } from '../../../types/modelData';

/**
 * Detach a model value while preserving the own keys a write may address.
 * @param value - A defined default in the model's value domain.
 * @returns An independent copy of the same defined value.
 */
export function copyWriteValue(
  value: Exclude<ModelValue, undefined>,
): Exclude<ModelValue, undefined>;
/**
 * Detach a returned value while preserving the own keys a write may address.
 * @param value - An acyclic JSON-like value or an absent entry.
 * @returns Independent writable data with the original key enumerability.
 * @throws TypeError if the entry is outside the model's value domain.
 */
export function copyWriteValue(value: unknown): ModelValue;
export function copyWriteValue(value: unknown): ModelValue {
  if (
    value === undefined ||
    value === null ||
    typeof value === 'boolean' ||
    typeof value === 'number' ||
    typeof value === 'string'
  )
    return value;
  if (isArray(value)) return value.map(copyWriteValue);
  if (!isPlainObject(value))
    throw new TypeError('Expected a reaction write value');
  const copy: Record<string, ModelValue> = {};
  for (const key of Object.getOwnPropertyNames(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    Object.defineProperty(copy, key, {
      value: copyWriteValue(Reflect.get(value, key)),
      enumerable: descriptor?.enumerable,
      writable: true,
      configurable: true,
    });
  }
  return copy;
}
