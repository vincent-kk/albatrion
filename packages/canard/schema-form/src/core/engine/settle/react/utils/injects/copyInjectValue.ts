import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { ModelValue } from '../../../types/modelData';

/**
 * Detach a returned value while preserving the own keys a write may address.
 * @param value - An acyclic JSON-like value or an absent entry.
 * @returns Independent writable data with the original key enumerability.
 * @throws TypeError if the entry is outside the model's value domain.
 */
export function copyInjectValue(value: unknown): ModelValue {
  if (
    value === undefined ||
    value === null ||
    typeof value === 'boolean' ||
    typeof value === 'number' ||
    typeof value === 'string'
  )
    return value;
  if (isArray(value)) return value.map(copyInjectValue);
  if (!isPlainObject(value)) throw new TypeError('Expected an injection value');
  const copy: Record<string, ModelValue> = {};
  for (const key of Object.getOwnPropertyNames(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    Object.defineProperty(copy, key, {
      value: copyInjectValue(Reflect.get(value, key)),
      enumerable: descriptor?.enumerable,
      writable: true,
      configurable: true,
    });
  }
  return copy;
}
