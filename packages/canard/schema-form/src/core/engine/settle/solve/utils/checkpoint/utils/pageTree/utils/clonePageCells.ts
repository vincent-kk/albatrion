/**
 * Copy the occupied cells of a page belonging to a sealed version.
 * @param previous - Cell array from the immutable page
 * @returns An array that the current editor may change in place.
 */
export function clonePageCells<Value>(previous: readonly (Value | undefined)[]): (Value | undefined)[] {
  return previous.slice();
}
