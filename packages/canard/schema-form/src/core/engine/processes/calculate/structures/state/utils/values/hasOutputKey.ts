/**
 * Tell whether an object publishes a key. Reserved output places have no enumerable property.
 * @param output - A projected object or its private twin.
 * @param key - The property name whose published presence is needed.
 * @returns Whether the name is an own enumerable key.
 */
export function hasOutputKey(output: object, key: string): boolean {
  return Object.prototype.propertyIsEnumerable.call(output, key);
}
