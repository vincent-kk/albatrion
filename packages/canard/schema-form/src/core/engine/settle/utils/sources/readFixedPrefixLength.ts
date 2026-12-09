import type { BlueprintNode } from '../../../blueprint';

/**
 * Read the bound of the authored fixed positions across the array's layouts.
 * @param layouts - Array layouts that can own positional source bindings.
 * @returns The longest fixed prefix, or zero when none is declared.
 */
export function readFixedPrefixLength(
  layouts: readonly BlueprintNode[],
): number {
  return layouts.reduce(
    (length, { prefixItems }) => Math.max(length, prefixItems?.length ?? 0),
    0,
  );
}
