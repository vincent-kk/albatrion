import { isArray, isPlainObject } from '@winglet/common-utils/filter';

/**
 * Read a caller's input once into plain data, so a getter is never read twice in one call.
 * @param value - Raw caller value or an updater's result
 * @param active - Containers on the current copy path; a repeated one is a cycle
 * @returns A copy of plain objects and arrays with each own key read once, its enumerability and
 * the array holes kept; other values, opaque objects and cyclic references are returned as given
 * @throws What a getter or an own-key trap of the input throws
 */
export function copyCallerInput(
  value: unknown,
  active: Set<object> = new Set(),
): unknown {
  if (value === null || typeof value !== 'object' || active.has(value))
    return value;
  const list = isArray(value);
  if (!list && !isPlainObject(value)) return value;
  active.add(value);
  const copy: object = list ? new Array<unknown>(value.length) : {};
  for (const key of Object.getOwnPropertyNames(value)) {
    if (list && key === 'length') continue;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor) continue;
    const read =
      'value' in descriptor ? descriptor.value : descriptor.get?.call(value);
    Object.defineProperty(copy, key, {
      value: copyCallerInput(read, active),
      enumerable: descriptor.enumerable,
      writable: true,
      configurable: true,
    });
  }
  active.delete(value);
  return copy;
}
