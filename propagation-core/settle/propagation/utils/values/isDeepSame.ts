import { isSame } from './isSame';

/**
 * Tell whether two values are structurally equal: containers by their keys and an array never equal to an object,
 * leaves by `isSame`.
 * @param a - A value.
 * @param b - The value to compare with.
 */
export function isDeepSame(a: unknown, b: unknown): boolean {
  if (isSame(a, b)) return true;
  if (
    a === null ||
    b === null ||
    typeof a !== 'object' ||
    typeof b !== 'object'
  )
    return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a as object);
  if (ka.length !== Object.keys(b as object).length) return false;
  for (const k of ka)
    if (!(k in (b as object)) || !isDeepSame((a as any)[k], (b as any)[k]))
      return false;
  return true;
}
