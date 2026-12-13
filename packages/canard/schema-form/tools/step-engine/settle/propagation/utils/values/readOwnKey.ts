/**
 * Read a declared name on caller data or on a copy of it (MODEL 278: an object input supplies its declared own keys):
 * only a key the data holds itself counts, so a declared name that is also an `Object.prototype` member
 * (`constructor`, `toString`) reads absent on data that does not hold it.
 * @param record - A plain object of caller data, of load data or of a copy made from either.
 * @param key - A declared name.
 * @returns The value of `record`'s own key `key`, or undefined when `record` does not hold that key.
 */
export function readOwnKey<V>(record: Readonly<Record<string, V>>, key: string): V | undefined {
  return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;
}
