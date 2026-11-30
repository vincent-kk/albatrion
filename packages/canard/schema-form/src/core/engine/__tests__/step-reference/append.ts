/**
 * Address the child with an unescaped object key or array position.
 * A property named exactly `*` takes the package's percent escape `%2A`, so the address is not read as the wildcard.
 * @param parent - Canonical parent pointer.
 * @param name - The child key before JSON Pointer escaping.
 * @returns Canonical child pointer.
 */
export function append(parent: string, name: string): string {
  if (name === '*') return parent + '/%2A';
  return parent + '/' + name.replace(/~/g, '~0').replace(/\//g, '~1');
}
