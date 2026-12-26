/** Percent escapes of the property names that the pointer convention reads as operators. */
const RESERVED: ReadonlyMap<string, string> = new Map([
  ['*', '%2A'],
  ['@', '%40'],
  ['.', '%2E'],
  ['..', '%2E%2E'],
]);

/**
 * Address the child with an unescaped object key or array position.
 * A property named exactly `*`, `@`, `.` or `..` takes the package's percent escape (`%2A`, `%40`, `%2E`, `%2E%2E`),
 * so the address is not read as the wildcard, the context, the current step or the parent step.
 * @param parent - Canonical parent pointer.
 * @param name - The child key before JSON Pointer escaping.
 * @returns Canonical child pointer.
 */
export function append(parent: string, name: string): string {
  const escaped = RESERVED.get(name);
  if (escaped !== undefined) return parent + '/' + escaped;
  return parent + '/' + name.replace(/~/g, '~0').replace(/\//g, '~1');
}
