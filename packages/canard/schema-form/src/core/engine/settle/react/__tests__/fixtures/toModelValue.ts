import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { ModelValue } from '../../../types/modelData';

/**
 * Validate a reference reading as an acyclic value in the reaction contract.
 * @param value - Reference reading or returned value.
 * @returns The same reading with its JSON-like type established.
 * @throws TypeError if the reference fixture uses a value outside the model.
 */
export function toModelValue(value: unknown): ModelValue {
  if (
    value === null ||
    value === undefined ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  )
    return value;
  if (
    (isArray(value) && value.every(isModelValue)) ||
    (isPlainObject(value) && Object.values(value).every(isModelValue))
  )
    return value;
  throw new TypeError('Expected model value');
}

/**
 * Recursively validate nested readings without allocating replacement values.
 * @param value - One nested reference reading.
 * @returns Whether it belongs to the model.
 */
function isModelValue(value: unknown): value is ModelValue {
  toModelValue(value);
  return true;
}
