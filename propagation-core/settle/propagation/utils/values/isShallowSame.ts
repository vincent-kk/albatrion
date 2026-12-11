import { isSame } from './isSame';

/**
 * Tell whether two containers have the same keys with values the same by `isSame`, so the earlier output object
 * can be kept.
 * @param a - The earlier output.
 * @param b - The rebuilt output. Two arrays or two objects can match; an array never matches an object.
 */
export function isShallowSame(a: unknown, b: unknown): boolean {
  if (
    a === null ||
    b === null ||
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    Array.isArray(a) !== Array.isArray(b)
  )
    return false;
  const ka = Object.keys(a as object);
  if (ka.length !== Object.keys(b as object).length) return false;
  for (const k of ka)
    if (!(k in (b as object)) || !isSame((a as any)[k], (b as any)[k]))
      return false;
  return true;
}
