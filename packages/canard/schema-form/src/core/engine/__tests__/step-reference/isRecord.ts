import type { Value } from './types';

/**
 * Recognize the plain objects that the reference can decompose.
 * @param value - Candidate input or expression result.
 * @returns Whether the value is a plain record used as a container.
 */
export function isRecord(value: Value): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') return false;
  const parent = Reflect.getPrototypeOf(value);
  if (parent !== null && Reflect.getPrototypeOf(parent) !== null)
    return false;
  return Object.prototype.toString.call(value) === '[object Object]';
}
