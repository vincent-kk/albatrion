/**
 * Tell whether an object has no enumerable key, own or inherited.
 * @param v - An object.
 */
export function isEmptyObject(v: object): boolean {
  for (const _ in v) return false;
  return true;
}
