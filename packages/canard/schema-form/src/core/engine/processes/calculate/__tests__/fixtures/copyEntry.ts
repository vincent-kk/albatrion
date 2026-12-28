import { isDefinition } from './keepDefinitions';

/**
 * Copy containers and collections; keep every other value, the compiled form included, by identity.
 * @param value - Any value a form holds.
 * @returns The copy, which no later write changes. An empty set reads as undefined.
 */
export function copyEntry(value: unknown): unknown {
  if (typeof value !== 'object' || value === null || isDefinition(value))
    return value;
  if (Array.isArray(value)) return value.map(copyEntry);
  if (value instanceof Set) return value.size ? new Set(value) : undefined;
  if (value instanceof Map)
    return new Map([...value].map(([key, entry]) => [key, copyEntry(entry)]));
  if (Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [key, copyEntry(entry)]),
  );
}
