/**
 * Format an address as a JSON pointer: each segment escaped (`~` as `~0`, `/` as `~1`) after a slash; the root is ''.
 * @param segments - Names and positions from the root.
 * @returns The pointer.
 */
export function formatPath(segments: readonly (string | number)[]): string {
  let path = '';
  for (const segment of segments) path += `/${String(segment).replace(/~/g, '~0').replace(/\//g, '~1')}`;
  return path;
}
