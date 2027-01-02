/** Property names that the package's percent escapes stand for, the inverse of `append`. */
const RESERVED: ReadonlyMap<string, string> = new Map([
  ['%2A', '*'],
  ['%40', '@'],
  ['%2E', '.'],
  ['%2E%2E', '..'],
]);

/**
 * Read the property name or position a canonical pointer token addresses.
 * @param token - One token of a pointer that `append` produced.
 * @returns The unescaped name: a percent escape of a reserved name decoded, else `~1` and `~0` decoded.
 */
export function decodeToken(token: string): string {
  return RESERVED.get(token) ?? token.replace(/~1/g, '/').replace(/~0/g, '~');
}
