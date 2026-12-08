/**
 * Retarget the subtree authored at item zero to its current homogeneous item.
 * @param path - Child path as drawn in the template
 * @param array - Address of the array containing the tracked item
 * @param index - The tracked item's current index
 * @returns The live child path, or the original path when it belongs elsewhere
 */
export function rebaseBorrowArrayPath(path: string, array: string, index: number): string {
  const authored = array + '/0';
  return path === authored || path.startsWith(authored + '/')
    ? array + '/' + index + path.slice(authored.length)
    : path;
}
