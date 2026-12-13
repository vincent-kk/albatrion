/**
 * Reproduce the prefix order and element references of a spread with a final entry.
 * @param prefix - Engine-owned path or rank with ordinary indexed elements
 * @param entry - Last element of the new sequence
 * @returns A fresh array of the final length, with one own slot per entry
 */
export function appendArrayEntry<Element>(
  prefix: readonly Element[],
  entry: Element,
): Element[] {
  const length = prefix.length;
  const result = new Array<Element>(length + 1);
  for (let index = 0; index < length; index++) result[index] = prefix[index];
  result[length] = entry;
  return result;
}
