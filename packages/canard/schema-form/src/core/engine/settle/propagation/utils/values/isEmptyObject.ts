/**
 * Tell whether an object has no enumerable key, own or inherited.
 * @param record - An object.
 */
export function isEmptyObject(record: object): boolean {
  for (const _ in record) return false;
  return true;
}
