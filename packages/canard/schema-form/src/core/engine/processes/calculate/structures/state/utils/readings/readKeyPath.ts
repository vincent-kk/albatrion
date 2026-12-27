import { isArray } from '@winglet/common-utils/filter';

import { readMember } from './readUnownedValue/readMember';

/**
 * Follow names and positions into a stored value. A position can be spelled as a string.
 * @param value - The value.
 * @param steps - The names and positions.
 * @returns The part, or undefined when the value has none.
 */
export function readKeyPath(
  value: unknown,
  steps: readonly (string | number)[],
): unknown {
  return steps.reduce<unknown>(
    (part, step) =>
      readMember(part, isArray(part) ? Number(step) : String(step)),
    value,
  );
}
