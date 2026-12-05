import type { ModelValue } from '../../types/modelData';

/**
 * Set or clear a named key of a locally owned object without invoking its prototype setters.
 * @param object - Mutable merge result owned by this evaluation
 * @param key - Own property name from the patch
 * @param value - New value, with undefined removing the key
 */
export function setMergedKey(
  object: Record<string, ModelValue>,
  key: string,
  value: ModelValue,
): void {
  if (value === undefined) delete object[key];
  else
    Object.defineProperty(object, key, {
      value,
      enumerable: true,
      configurable: true,
      writable: true,
    });
}
