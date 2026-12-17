/**
 * Order the recognized keys of a whole object input (MODEL 278).
 * @param source - The caller's plain object.
 * @param declared - Names supplied by its declaration, in layout order.
 * @returns Declared own keys followed by the enumerable unknown keys.
 */
export function* readInputObjectKeys(source: object, declared?: ReadonlyMap<string, unknown> | null): IterableIterator<string> {
  if (declared) for (const key of declared.keys()) if (Object.prototype.hasOwnProperty.call(source, key)) yield key;
  for (const key of Object.keys(source)) if (!declared?.has(key)) yield key;
}
