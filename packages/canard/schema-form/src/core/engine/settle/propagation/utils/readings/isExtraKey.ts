/**
 * Tell whether a key of an object's stored record is one of its extras (MODEL 93, 126: the branch address holds the
 * undeclared keys): no declared child has that name and the key holds a value. The one classification of a record's
 * keys; whether the value is copied belongs to the reader (an output publishes copies, a reading shows the stored value).
 * @param declared - The object's declared child names (`childByKey` of its template).
 * @param record - The stored record.
 * @param key - An own enumerable key of `record`.
 * @returns True when the key is an extra.
 */
export function isExtraKey(declared: ReadonlyMap<string, unknown>, record: Readonly<Record<string, unknown>>, key: string): boolean {
  return !declared.has(key) && record[key] !== undefined;
}
