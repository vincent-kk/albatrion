import { pointer } from './pointer';

/**
 * Resolve an expression input, including the reserved form context token.
 * @param origin - Field or selector host providing relative context.
 * @param input - Authored expression input.
 * @returns A canonical pointer, the context token or an unresolved parent.
 */
export function readAddress(origin: string, input: string): string {
  if (input === '@') return input;
  const path = /(^|\/)\.{1,2}\/$/.test(input) ? input.slice(0, -1) : input;
  return pointer(origin, path, true);
}
