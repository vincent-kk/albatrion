/**
 * Address the child with an unescaped object key or array position.
 * @param parent - Canonical parent pointer.
 * @param name - The child key before JSON Pointer escaping.
 * @returns Canonical child pointer.
 */
export function append(parent: string, name: string): string {
  return parent + '/' + name.replace(/~/g, '~0').replace(/\//g, '~1');
}
