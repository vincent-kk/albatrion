import { readSpelledMember } from '../values/readSpelledMember';

/**
 * Follow names and positions into a stored value.
 * @param value - The value.
 * @param steps - The names and positions.
 * @returns The part, or undefined when the value has none.
 */
export function readKeyPath(
  value: unknown,
  steps: readonly (string | number)[],
): unknown {
  return steps.reduce(readSpelledMember, value);
}
