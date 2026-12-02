import { isArray } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

import type { ModelData } from '../../../types/modelData';

/** Schema containers already copied for this handler's private metadata. */
type SchemaCopies = Map<object, Record<string, ModelData> | ModelData[]>;

/**
 * Copy schema metadata, preserving repeated references within the private copy.
 * @param record - Schema keywords and values for one observation.
 * @param copies - Copy registry shared by the record and its descendants.
 * @returns A private metadata record whose callable leaves delegate to pure originals.
 */
export function isolateSchemaRecord(
  record: Readonly<Record<string, ModelData>>,
  copies: SchemaCopies = new Map(),
): Record<string, ModelData> {
  const existing = copies.get(record);
  if (existing && !isArray(existing)) return existing;
  const copy: Record<string, ModelData> = {};
  copies.set(record, copy);
  for (const [key, value] of Object.entries(record))
    setDataProperty(copy, key, isolateSchemaValue(value, copies));
  return copy;
}

/**
 * Isolate a nested schema value, including a delegate for a callable leaf.
 * @param value - One authored metadata value.
 * @param copies - Copy registry for the current metadata graph.
 * @returns The same scalar, copied data, or isolated callable.
 */
function isolateSchemaValue(value: ModelData, copies: SchemaCopies): ModelData {
  if (typeof value === 'function')
    return (...args: ModelData[]) => value(...args);
  if (isSchemaArray(value)) {
    const existing = copies.get(value);
    if (existing) return existing;
    const copy = new Array<ModelData>(value.length);
    copies.set(value, copy);
    value.forEach((item, index) => {
      copy[index] = isolateSchemaValue(item, copies);
    });
    return copy;
  }
  if (value !== null && typeof value === 'object')
    return isolateSchemaRecord(value, copies);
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
