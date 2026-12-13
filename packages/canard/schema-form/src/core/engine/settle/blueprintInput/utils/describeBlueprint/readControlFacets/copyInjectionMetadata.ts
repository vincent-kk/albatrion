import { isArray } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

/**
 * Isolate effective schema metadata for a callback, including metadata beyond the modeled keywords.
 * A callable leaf delegates to the original and keeps its own writable properties.
 * @param value - Metadata value from the selected schema.
 * @param copies - Previously copied containers in this metadata graph.
 * @returns An isolated value with shared container references preserved within its copy.
 */
export function copyInjectionMetadata(value: unknown, copies: WeakMap<object, object> = new WeakMap()): unknown {
  if (typeof value === 'function') return (...parameters: unknown[]) => Reflect.apply(value, undefined, parameters);
  if (value === null || typeof value !== 'object') return value;
  const previous = copies.get(value);
  if (previous) return previous;
  if (isArray(value)) {
    const list = new Array<unknown>(value.length);
    copies.set(value, list);
    value.forEach((entry, index) => { list[index] = copyInjectionMetadata(entry, copies); });
    return list;
  }
  const record: Record<string, unknown> = {};
  copies.set(value, record);
  for (const [key, entry] of Object.entries(value)) setDataProperty(record, key, copyInjectionMetadata(entry, copies));
  return record;
}
