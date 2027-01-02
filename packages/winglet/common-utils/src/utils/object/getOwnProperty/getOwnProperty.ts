import { hasOwnProperty } from '../../../libs/hasOwnProperty';

/**
 * Reads a property only when it belongs to the receiver.
 * @param target - Object on which to check ownership.
 * @param key - String, numeric, or symbol key.
 * @returns The value of the own property, or undefined when absent.
 * @throws Propagates errors from property access.
 */
export function getOwnProperty<T extends object, K extends keyof T>(target: T, key: K): T[K] | undefined;
export function getOwnProperty(target: object, key: PropertyKey): unknown;
export function getOwnProperty(target: object, key: PropertyKey): unknown {
  return hasOwnProperty(target, key) ? Reflect.get(target, key) : undefined;
}
