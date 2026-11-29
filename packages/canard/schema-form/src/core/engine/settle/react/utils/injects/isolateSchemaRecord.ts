import { isArray } from '@winglet/common-utils/filter';

import type { ModelData } from '../../../types/modelData';

/**
 * Copy schema metadata while leaving authored callable properties outside the copy.
 * @param record - Acyclic schema keywords and values for one observation.
 * @returns A private metadata record whose callable leaves delegate to pure originals.
 */
export function isolateSchemaRecord(
  record: Readonly<Record<string, ModelData>>,
): Record<string, ModelData> {
  return Object.fromEntries(
    Object.entries(record).map(([key, value]) => [
      key,
      isolateSchemaValue(value),
    ]),
  );
}

/**
 * Isolate a nested schema value, including a delegate for a callable leaf.
 * @param value - One authored metadata value.
 * @returns The same scalar, copied data, or isolated callable.
 */
function isolateSchemaValue(value: ModelData): ModelData {
  if (typeof value === 'function')
    return (...args: ModelData[]) => value(...args);
  if (isSchemaArray(value)) return value.map(isolateSchemaValue);
  if (value !== null && typeof value === 'object')
    return isolateSchemaRecord(value);
  return value;
}

/**
 * Distinguish a read-only array from a plain keyword record.
 * @param value - A modeled schema keyword value.
 * @returns Whether the value is an authored list.
 */
function isSchemaArray(value: ModelData): value is readonly ModelData[] {
  return isArray(value);
}
