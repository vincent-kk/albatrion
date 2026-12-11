/**
 * Tell whether an object has no enumerable key, own or inherited.
 * @param v - An object; a non-object counts as empty.
 */
export function isEmptyObject(v: unknown): boolean {
  for (const _ in v as object) return false;
  return true;
}
