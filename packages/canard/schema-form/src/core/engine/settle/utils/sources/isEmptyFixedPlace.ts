/**
 * Decide whether a position belongs to the fixed prefix without item membership.
 * @param index - Nonnegative index of the positional source binding.
 * @param fixedPrefixLength - Bound of the authored fixed positions.
 * @param extent - Installed extent for a whole write, or the greater of the
 *   extents before and after a list edit.
 * @returns Whether the position keeps its binding through the membership edit.
 */
export function isEmptyFixedPlace(
  index: number,
  fixedPrefixLength: number,
  extent: number,
): boolean {
  return index >= extent && index < fixedPrefixLength;
}
